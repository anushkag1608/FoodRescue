
const express = require("express");
const db = require("./db");

const {
    authenticate,
    authorize
} = require("./middleware");

const router = express.Router();

// VIEW AVAILABLE PICKUP TASKS
router.get(
    "/available",
    authenticate,
    authorize("volunteer"),
    async (req, res) => {
        try {
            const [rows] = await db.execute(
                `SELECT c.claim_id, f.food_id,
                 f.food_name, f.quantity,
                 f.pickup_location, f.expiry_time,
                 u.name AS ngo_name
                 FROM claims c
                 JOIN food_listings f
                 ON c.food_id = f.food_id
                 JOIN users u
                 ON c.ngo_id = u.user_id
                 LEFT JOIN pickups p
                 ON c.claim_id = p.claim_id
                 WHERE p.pickup_id IS NULL
                 AND c.claim_status = 'pending'
                 AND f.status = 'claimed'
                 AND f.expiry_time > NOW()`
            );

            res.json({
                success: true,
                pickups: rows
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to retrieve pickups"
            });
        }
    }
);

// ACCEPT A PICKUP TASK
router.post(
    "/accept/:claim_id",
    authenticate,
    authorize("volunteer"),
    async (req, res) => {

        const claimId = Number(req.params.claim_id);
        let connection;

        if (!Number.isInteger(claimId) || claimId <= 0) {
            return res.status(400).json({
                message: "Invalid claim ID"
            });
        }

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            const [claims] = await connection.execute(
                `SELECT c.claim_id
                 FROM claims c
                 JOIN food_listings f
                 ON c.food_id = f.food_id
                 WHERE c.claim_id = ?
                 AND c.claim_status = 'pending'
                 AND f.status = 'claimed'
                 AND f.expiry_time > NOW()
                 FOR UPDATE`,
                [claimId]
            );

            if (claims.length === 0) {
                await connection.rollback();

                return res.status(409).json({
                    message: "Pickup is unavailable"
                });
            }

            const [existing] = await connection.execute(
                `SELECT pickup_id FROM pickups
                 WHERE claim_id = ? FOR UPDATE`,
                [claimId]
            );

            if (existing.length > 0) {
                await connection.rollback();

                return res.status(409).json({
                    message: "Pickup already assigned"
                });
            }

            const [result] = await connection.execute(
                `INSERT INTO pickups
                 (claim_id, volunteer_id)
                 VALUES (?, ?)`,
                [claimId, req.user.user_id]
            );

            await connection.commit();

            res.status(201).json({
                success: true,
                message: "Pickup accepted successfully!",
                pickup_id: result.insertId
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            if (error.code === "ER_DUP_ENTRY") {
                return res.status(409).json({
                    message: "Pickup already assigned"
                });
            }

            console.error(error.code);

            res.status(500).json({
                message: "Failed to accept pickup"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// VIEW VOLUNTEER'S OWN PICKUPS
router.get(
    "/my-pickups",
    authenticate,
    authorize("volunteer"),
    async (req, res) => {
        try {
            const [rows] = await db.execute(
                `SELECT p.*, f.food_name,
                 f.quantity, f.pickup_location,
                 f.expiry_time,
                 u.name AS ngo_name
                 FROM pickups p
                 JOIN claims c
                 ON p.claim_id = c.claim_id
                 JOIN food_listings f
                 ON c.food_id = f.food_id
                 JOIN users u
                 ON c.ngo_id = u.user_id
                 WHERE p.volunteer_id = ?
                 ORDER BY p.created_at DESC`,
                [req.user.user_id]
            );

            res.json({
                success: true,
                pickups: rows
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to retrieve pickups"
            });
        }
    }
);

// UPDATE PICKUP STATUS
router.patch(
    "/:pickup_id/status",
    authenticate,
    authorize("volunteer"),
    async (req, res) => {

        const pickupId = Number(req.params.pickup_id);
        const { status } = req.body;

        let connection;

        if (
            !Number.isInteger(pickupId) ||
            pickupId <= 0 ||
            !["picked_up", "delivered"].includes(status)
        ) {
            return res.status(400).json({
                message: "Invalid pickup ID or status"
            });
        }

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            const [rows] = await connection.execute(
                `SELECT p.*, c.food_id,
                 (f.expiry_time <= NOW()) AS expired
                 FROM pickups p
                 JOIN claims c
                 ON p.claim_id = c.claim_id
                 JOIN food_listings f
                 ON c.food_id = f.food_id
                 WHERE p.pickup_id = ?
                 AND p.volunteer_id = ?
                 FOR UPDATE`,
                [pickupId, req.user.user_id]
            );

            if (rows.length === 0) {
                await connection.rollback();

                return res.status(404).json({
                    message: "Pickup not found"
                });
            }

            const pickup = rows[0];

            const validTransition =
                (pickup.pickup_status === "pending" &&
                 status === "picked_up") ||
                (pickup.pickup_status === "picked_up" &&
                 status === "delivered");

            if (!validTransition) {
                await connection.rollback();

                return res.status(409).json({
                    message: "Invalid status transition"
                });
            }

            if (pickup.expired) {
                await connection.rollback();

                return res.status(409).json({
                    message: "Food donation has expired"
                });
            }

            await connection.execute(
                `UPDATE pickups
                 SET pickup_status = ?
                 WHERE pickup_id = ?`,
                [status, pickupId]
            );

            if (status === "delivered") {

                await connection.execute(
                    `UPDATE claims
                     SET claim_status = 'completed'
                     WHERE claim_id = ?`,
                    [pickup.claim_id]
                );

                await connection.execute(
                    `UPDATE food_listings
                     SET status = 'completed'
                     WHERE food_id = ?`,
                    [pickup.food_id]
                );
            }

            await connection.commit();

            res.json({
                success: true,
                message: "Pickup status updated!",
                status: status
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error(error.code);

            res.status(500).json({
                message: "Failed to update pickup"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

module.exports = router;
