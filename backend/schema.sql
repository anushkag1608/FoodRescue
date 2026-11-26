
CREATE DATABASE IF NOT EXISTS foodrescue;

USE foodrescue;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('restaurant', 'ngo', 'volunteer') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS food_listings (
    food_id INT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id INT NOT NULL,
    food_name VARCHAR(150) NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    pickup_location VARCHAR(255) NOT NULL,
    expiry_time DATETIME NOT NULL,
    description TEXT,
    status ENUM('available', 'claimed', 'completed')
        DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS claims (
    claim_id INT AUTO_INCREMENT PRIMARY KEY,
    food_id INT NOT NULL UNIQUE,
    ngo_id INT NOT NULL,
    claim_status ENUM('pending', 'completed')
        DEFAULT 'pending',
    claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (food_id) REFERENCES food_listings(food_id),
    FOREIGN KEY (ngo_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS pickups (
    pickup_id INT AUTO_INCREMENT PRIMARY KEY,
    claim_id INT NOT NULL UNIQUE,
    volunteer_id INT NOT NULL,
    pickup_status ENUM('pending', 'picked_up', 'delivered')
        DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (claim_id) REFERENCES claims(claim_id),
    FOREIGN KEY (volunteer_id) REFERENCES users(user_id)
);

SHOW TABLES;
