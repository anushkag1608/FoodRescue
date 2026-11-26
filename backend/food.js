
const express = require("express");
const db = require("./db");

const {
    authenticate,
    authorize
} = require("./middleware");

const router = express.Router();

// POST FOOD DONATION
router.post(
    "/",
    authenticate,
    authorize("restaurant"),
    async (req, res) => {
        try {
            const {
                food_name,
                quantity,
                pickup_location,
                expiry_time,
                description
            } = req.body;

            const amount = Number(quantity);

            if (
                typeof food_name !== "string" ||
                !food_name.trim() ||
                food_name.length > 150 ||
                !Number.isInteger(amount) ||
                amount <= 0 ||
                amount > 2147483647 ||
                typeof pickup_location !== "string" ||
                !pickup_location.trim() ||
                pickup_location.length > 255 ||
                typeof expiry_time !== "string" ||
                !Number.isFinite(Date.parse(expiry_time)) ||
                (description != null &&
                    typeof description !== "string")
            ) {
                return res.status(400).json({
                    message: "Enter valid food details"
                });
            }

            const expiry = new Date(expiry_time);

            if (expiry <= new Date()) {
                return res.status(400).json({
                    message: "Expiry time must be in the future"
                });
            }

            const [result] = await db.execute(
                `INSERT INTO food_listings
                (restaurant_id, food_name, quantity,
                pickup_location, expiry_time, description)
                VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    req.user.user_id,
                    food_name.trim(),
                    amount,
                    pickup_location.trim(),
                    expiry,
                    description || ""
                ]
            );

            res.status(201).json({
                success: true,
                message: "Food donation posted successfully!",
                food_id: result.insertId
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to post donation"
            });
        }
    }
);

// VIEW AVAILABLE FOOD
router.get(
    "/",
    authenticate,
    async (req, res) => {
        try {
            const [rows] = await db.execute(
                `SELECT f.*, u.name AS restaurant_name
                 FROM food_listings f
                 JOIN users u
                 ON f.restaurant_id = u.user_id
                 WHERE f.status = 'available'
                 AND f.expiry_time > NOW()
                 ORDER BY f.created_at DESC`
            );

            res.json({
                success: true,
                listings: rows
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to retrieve food listings"
            });
        }
    }
);

// VIEW RESTAURANT'S OWN DONATIONS
router.get(
    "/my-listings",
    authenticate,
    authorize("restaurant"),
    async (req, res) => {
        try {
            const [rows] = await db.execute(
                `SELECT * FROM food_listings
                 WHERE restaurant_id = ?
                 ORDER BY created_at DESC`,
                [req.user.user_id]
            );

            res.json({
                success: true,
                listings: rows
            });

        } catch (error) {
            console.error(error.code);

            res.status(500).json({
                message: "Failed to retrieve donations"
            });
        }
    }
);

module.exports = router;
