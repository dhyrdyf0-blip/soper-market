CREATE TABLE IF NOT EXISTS order_payments (
 order_id INT PRIMARY KEY,
 method ENUM('cash','transfer') NOT NULL,
 notification ENUM('pending','telegram','whatsapp','failed','disabled') NOT NULL DEFAULT 'pending',
 FOREIGN KEY(order_id) REFERENCES orders(id)
);
