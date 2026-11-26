
const express = require("express");
const db = require("./db");

const {
    authenticate,
    authorize
} = require("./middleware");

const router = express.Router();

// CLAIM FOOD DONATION
router.post(
    "/:food_id",
    authenticate,
    authorize("ngo"),
    async (req, res) => {

        const foodId = Number(req.params.food_id);
        let connection;

        if (!Number.isInteger(foodId) || foodId <= 0) {
            return res.status(400).json({
                message: "Invalid food ID"
            });
        }

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            const [foods] = await connection.execute(
                `SELECT * FROM food_listings
                 WHERE food_id = ?
                 AND status = 'available'
                 AND expiry_time > NOW()
                 FOR UPDATE`,
                [foodId]
            );

            if (foods.length === 0) {
                await connection.rollback();

                return res.status(409).json({
                    message: "Food is no longer available"
                });
            }

            const [result] = await connection.execute(
                `INSERT INTO claims (food_id, ngo_id)
                 VALUES (?, ?)`,
                [foodId, req.user.user_id]
            );

            await connection.execute(
                `UPDATE food_listings
                 SET status = 'claimed'
                 WHERE food_id = ?`,
                [foodId]
            );

            await connection.commit();

            res.status(201).json({
                success: true,
                message: "Food claimed successfully!",
                claim_id: result.insertId
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error(error.code);

            res.status(500).json({
                message: "Failed to claim food"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// VIEW NGO'S CLAIMED DONATIONS
router.get(
    "/my-claims",
    authenticate,
    authorize("ngo"),
    async (req, res) => {
        try {
            const [rows] = await db.execute(
                `SELECT c.*, f.food_name,
                 f.quantity, f.pickup_location,
                 f.expiry_time,
                 f.status AS food_status
                 FROM claims c
                 JOIN food_listings f
                 ON c.food_id = f.food_id
                 WHERE c.ngo_id = ?
                 ORDER BY c.claimed_at DESC`,
                [req.user.user_id]
            );

            res.json({
                success: true,
                claims: rows
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to retrieve claims"
            });
        }
    }
);

module.exports = router;
