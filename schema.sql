SET NAMES utf8mb4;
CREATE TABLE users (
 id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL,
 email VARCHAR(254) UNIQUE NOT NULL, password VARCHAR(255) NOT NULL,
 admin BOOLEAN DEFAULT FALSE
);
CREATE TABLE products (
 id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL,
 category VARCHAR(60) NOT NULL, unit VARCHAR(50) NOT NULL, image VARCHAR(60) NOT NULL,
 price INT UNSIGNED NOT NULL, stock INT UNSIGNED NOT NULL, active BOOLEAN DEFAULT TRUE
);
CREATE TABLE orders (
 id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL,
 phone VARCHAR(20) NOT NULL, address VARCHAR(300) NOT NULL,
 total BIGINT NOT NULL, status INT DEFAULT 0, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE items (
 order_id INT, product_id INT, name VARCHAR(100) NOT NULL, unit VARCHAR(50) NOT NULL,
 price INT NOT NULL, qty INT NOT NULL, PRIMARY KEY(order_id,product_id),
 FOREIGN KEY(order_id) REFERENCES orders(id), FOREIGN KEY(product_id) REFERENCES products(id)
);
INSERT INTO products(name,category,unit,image,price,stock) VALUES
('فراولة طازجة','فواكه','علبة ٢٥٠ جم','strawberry',1250,40),
('بروكلي أخضر','خضروات','٥٠٠ جم','broccoli',790,20),
('كرواسون بالزبدة','مخبوزات','حبتان','croissant',600,25),
('حليب كامل الدسم','ألبان','١ لتر','glass_of_milk',650,30),
('تفاح أحمر','فواكه','١ كجم','apple',950,50),
('أفوكادو','فواكه','حبة','avocado',450,30),
('طماطم محلية','خضروات','١ كجم','tomato',500,40),
('جبن شيدر','ألبان','٢٠٠ جم','cheese_wedge',1500,40),
('موز','فواكه','١ كجم','banana',650,30),
('خبز فرنسي','مخبوزات','رغيف','baguette_bread',350,30),
('جزر','خضروات','١ كجم','carrot',495,20),
('عصير استوائي','مشروبات','٥٠٠ مل','tropical_drink',800,30);
