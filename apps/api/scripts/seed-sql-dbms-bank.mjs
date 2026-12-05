import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import dotenv from "dotenv";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env"), override: false });
dotenv.config({ path: path.resolve(process.cwd(), ".env"), override: false });

const BANK_PATH = path.resolve(
  "C:/Users/RUDRA/.gemini/antigravity/brain/bc5a47a2-ca31-4f2b-98e3-37e684c7ad0a/question_bank.json"
);

// SQLite-compatible schemas & rich sample data for all 7 domains
const SQLITE_SCHEMAS = {
  car_showroom: {
    schemaSql: `
      CREATE TABLE cars (car_id INTEGER PRIMARY KEY, brand TEXT NOT NULL, model TEXT NOT NULL, price REAL NOT NULL, stock INTEGER NOT NULL);
      CREATE TABLE salesmen (salesman_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
      CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, joined_at TEXT NOT NULL);
      CREATE TABLE sales (sale_id INTEGER PRIMARY KEY, car_id INTEGER NOT NULL, customer_id INTEGER NOT NULL, salesman_id INTEGER NOT NULL, sold_at TEXT NOT NULL, amount REAL NOT NULL, FOREIGN KEY (car_id) REFERENCES cars(car_id), FOREIGN KEY (customer_id) REFERENCES customers(customer_id), FOREIGN KEY (salesman_id) REFERENCES salesmen(salesman_id));
      CREATE INDEX idx_cust_city_joined ON customers(city, joined_at);
    `,
    seedSql: `
      INSERT INTO cars VALUES
        (1, 'Toyota', 'Fortuner', 3500000, 4),
        (2, 'Toyota', 'Hyryder', 1650000, 2),
        (3, 'Honda', 'City', 1400000, 6),
        (4, 'Hyundai', 'Creta', 1550000, 1),
        (5, 'Tata', 'Nexon', 1100000, 8),
        (6, 'Maruti', 'Swift', 800000, 10);
      INSERT INTO salesmen VALUES
        (1, 'Vikram Joshi', 'Mumbai'),
        (2, 'Neha Kulkarni', 'Pune'),
        (3, 'Arjun Rao', 'Delhi'),
        (4, 'Sara Khan', 'Bengaluru');
      INSERT INTO customers VALUES
        (1, 'Riya Mehta', 'Mumbai', '2025-02-14'),
        (2, 'Arun Verma', 'Delhi', '2025-06-20'),
        (3, 'Meera Iyer', 'Pune', '2024-11-05'),
        (4, 'Kabir Shah', 'Mumbai', '2025-09-10'),
        (5, 'Ananya Das', 'Bengaluru', '2026-01-12');
      INSERT INTO sales VALUES
        (1, 1, 1, 1, '2025-03-01', 3450000),
        (2, 2, 2, 2, '2025-07-15', 1650000),
        (3, 3, 3, 1, '2025-08-19', 1380000),
        (4, 4, 4, 3, '2025-10-02', 1550000),
        (5, 5, 1, 2, '2026-02-11', 1100000);
    `,
    tables: [
      { name: "cars", columns: [{ name: "car_id", type: "INTEGER", key: "PK" }, { name: "brand", type: "TEXT" }, { name: "model", type: "TEXT" }, { name: "price", type: "REAL" }, { name: "stock", type: "INTEGER" }] },
      { name: "salesmen", columns: [{ name: "salesman_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "city", type: "TEXT" }] },
      { name: "customers", columns: [{ name: "customer_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "city", type: "TEXT", key: "IDX" }, { name: "joined_at", type: "TEXT", key: "IDX" }] },
      { name: "sales", columns: [{ name: "sale_id", type: "INTEGER", key: "PK" }, { name: "car_id", type: "INTEGER", key: "FK" }, { name: "customer_id", type: "INTEGER", key: "FK" }, { name: "salesman_id", type: "INTEGER", key: "FK" }, { name: "sold_at", type: "TEXT" }, { name: "amount", type: "REAL" }] },
    ],
  },
  zoo: {
    schemaSql: `
      CREATE TABLE enclosures (enclosure_id INTEGER PRIMARY KEY, name TEXT NOT NULL, zone TEXT NOT NULL, capacity INTEGER NOT NULL);
      CREATE TABLE animals (animal_id INTEGER PRIMARY KEY, enclosure_id INTEGER NOT NULL, species TEXT NOT NULL, name TEXT NOT NULL, birth_date TEXT NOT NULL, weight_kg REAL NOT NULL, FOREIGN KEY (enclosure_id) REFERENCES enclosures(enclosure_id));
      CREATE TABLE keepers (keeper_id INTEGER PRIMARY KEY, name TEXT NOT NULL, shift TEXT NOT NULL);
      CREATE TABLE feedings (feed_id INTEGER PRIMARY KEY, animal_id INTEGER NOT NULL, keeper_id INTEGER NOT NULL, fed_at TEXT NOT NULL, food TEXT NOT NULL, FOREIGN KEY (animal_id) REFERENCES animals(animal_id), FOREIGN KEY (keeper_id) REFERENCES keepers(keeper_id));
    `,
    seedSql: `
      INSERT INTO enclosures VALUES
        (1, 'Savannah Pride', 'North', 5),
        (2, 'Bengal Trail', 'East', 4),
        (3, 'Aviary Dome', 'South', 20),
        (4, 'Reptile House', 'West', 10);
      INSERT INTO animals VALUES
        (1, 1, 'Lion', 'Simba', '2021-05-10', 190.5),
        (2, 1, 'Lion', 'Nala', '2022-06-01', 150.0),
        (3, 2, 'Bengal Tiger', 'Shera', '2020-11-20', 220.0),
        (4, 2, 'White Tiger', 'Snow', date('now', '-30 days'), 45.0),
        (5, 3, 'Peacock', 'Neel', '2023-03-15', 4.5),
        (6, 1, 'Lion', 'Cubby', date('now', '-20 days'), 18.0);
      INSERT INTO keepers VALUES
        (1, 'Ramesh', 'Morning'),
        (2, 'Sita', 'Evening'),
        (3, 'Mohan', 'Night');
      INSERT INTO feedings VALUES
        (1, 1, 1, '2026-11-28 08:00:00', 'Meat'),
        (2, 2, 1, '2026-11-28 08:15:00', 'Meat'),
        (3, 3, 2, '2026-11-28 17:00:00', 'Meat'),
        (4, 1, 2, '2026-11-29 17:30:00', 'Meat'),
        (5, 5, 1, '2026-11-29 09:00:00', 'Seeds');
    `,
    tables: [
      { name: "enclosures", columns: [{ name: "enclosure_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "zone", type: "TEXT" }, { name: "capacity", type: "INTEGER" }] },
      { name: "animals", columns: [{ name: "animal_id", type: "INTEGER", key: "PK" }, { name: "enclosure_id", type: "INTEGER", key: "FK" }, { name: "species", type: "TEXT" }, { name: "name", type: "TEXT" }, { name: "birth_date", type: "TEXT" }, { name: "weight_kg", type: "REAL" }] },
      { name: "keepers", columns: [{ name: "keeper_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "shift", type: "TEXT" }] },
      { name: "feedings", columns: [{ name: "feed_id", type: "INTEGER", key: "PK" }, { name: "animal_id", type: "INTEGER", key: "FK" }, { name: "keeper_id", type: "INTEGER", key: "FK" }, { name: "fed_at", type: "TEXT" }, { name: "food", type: "TEXT" }] },
    ],
  },
  bus_transport: {
    schemaSql: `
      CREATE TABLE buses (bus_id INTEGER PRIMARY KEY, reg_no TEXT NOT NULL, seats INTEGER NOT NULL, depot TEXT NOT NULL);
      CREATE TABLE routes (route_id INTEGER PRIMARY KEY, source TEXT NOT NULL, destination TEXT NOT NULL, distance_km INTEGER NOT NULL);
      CREATE TABLE trips (trip_id INTEGER PRIMARY KEY, bus_id INTEGER NOT NULL, route_id INTEGER NOT NULL, departed_at TEXT NOT NULL, fare REAL NOT NULL, FOREIGN KEY (bus_id) REFERENCES buses(bus_id), FOREIGN KEY (route_id) REFERENCES routes(route_id));
      CREATE TABLE tickets (ticket_id INTEGER PRIMARY KEY, trip_id INTEGER NOT NULL, passenger_name TEXT NOT NULL, seat_no INTEGER NOT NULL, booked_at TEXT NOT NULL, FOREIGN KEY (trip_id) REFERENCES trips(trip_id));
    `,
    seedSql: `
      INSERT INTO buses VALUES
        (1, 'MH-12-AB-1001', 45, 'North'),
        (2, 'MH-12-CD-2002', 50, 'South'),
        (3, 'MH-12-EF-3003', 32, 'East'),
        (4, 'MH-12-GH-4004', 42, 'North');
      INSERT INTO routes VALUES
        (1, 'Pune', 'Mumbai', 150),
        (2, 'Mumbai', 'Nashik', 170),
        (3, 'Pune', 'Goa', 450);
      INSERT INTO trips VALUES
        (1, 1, 1, '2026-11-25 07:00:00', 450),
        (2, 2, 1, '2026-11-25 09:00:00', 500),
        (3, 3, 2, '2026-11-26 08:00:00', 380);
      INSERT INTO tickets VALUES
        (1, 1, 'Aarav', 1, '2026-11-24 10:00:00'),
        (2, 1, 'Diya', 2, '2026-11-24 11:00:00'),
        (3, 1, 'Rohan', 3, '2026-11-24 12:00:00'),
        (4, 2, 'Sneha', 5, '2026-11-24 14:00:00'),
        (5, 3, 'Karan', 8, '2026-11-25 15:00:00'),
        (6, 2, 'Pooja', 6, '2026-11-25 16:00:00');
    `,
    tables: [
      { name: "buses", columns: [{ name: "bus_id", type: "INTEGER", key: "PK" }, { name: "reg_no", type: "TEXT" }, { name: "seats", type: "INTEGER" }, { name: "depot", type: "TEXT" }] },
      { name: "routes", columns: [{ name: "route_id", type: "INTEGER", key: "PK" }, { name: "source", type: "TEXT" }, { name: "destination", type: "TEXT" }, { name: "distance_km", type: "INTEGER" }] },
      { name: "trips", columns: [{ name: "trip_id", type: "INTEGER", key: "PK" }, { name: "bus_id", type: "INTEGER", key: "FK" }, { name: "route_id", type: "INTEGER", key: "FK" }, { name: "departed_at", type: "TEXT" }, { name: "fare", type: "REAL" }] },
      { name: "tickets", columns: [{ name: "ticket_id", type: "INTEGER", key: "PK" }, { name: "trip_id", type: "INTEGER", key: "FK" }, { name: "passenger_name", type: "TEXT" }, { name: "seat_no", type: "INTEGER" }, { name: "booked_at", type: "TEXT" }] },
    ],
  },
  library: {
    schemaSql: `
      CREATE TABLE books (book_id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL);
      CREATE TABLE members (member_id INTEGER PRIMARY KEY, name TEXT NOT NULL, joined_at TEXT NOT NULL);
      CREATE TABLE borrowings (borrow_id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, member_id INTEGER NOT NULL, borrowed_on TEXT NOT NULL, returned_on TEXT, FOREIGN KEY (book_id) REFERENCES books(book_id), FOREIGN KEY (member_id) REFERENCES members(member_id));
    `,
    seedSql: `
      INSERT INTO books VALUES
        (1, 'Dune', 'Frank Herbert', 'Fiction', 499),
        (2, 'The Hobbit', 'J.R.R. Tolkien', 'Fiction', 350),
        (3, 'Clean Code', 'Robert Martin', 'Tech', 750),
        (4, 'Sapiens', 'Yuval Harari', 'History', 520),
        (5, '1984', 'George Orwell', 'Fiction', 299);
      INSERT INTO members VALUES
        (1, 'Amit', '2024-01-10'),
        (2, 'Priya', '2024-05-18'),
        (3, 'Nikhil', '2025-02-22');
      INSERT INTO borrowings VALUES
        (1, 1, 1, '2026-10-01', '2026-10-15'),
        (2, 1, 1, '2026-11-01', NULL),
        (3, 2, 1, '2026-11-05', '2026-11-18'),
        (4, 1, 2, '2026-11-10', NULL),
        (5, 3, 2, '2026-11-12', '2026-11-20');
    `,
    tables: [
      { name: "books", columns: [{ name: "book_id", type: "INTEGER", key: "PK" }, { name: "title", type: "TEXT" }, { name: "author", type: "TEXT" }, { name: "category", type: "TEXT" }, { name: "price", type: "REAL" }] },
      { name: "members", columns: [{ name: "member_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "joined_at", type: "TEXT" }] },
      { name: "borrowings", columns: [{ name: "borrow_id", type: "INTEGER", key: "PK" }, { name: "book_id", type: "INTEGER", key: "FK" }, { name: "member_id", type: "INTEGER", key: "FK" }, { name: "borrowed_on", type: "TEXT" }, { name: "returned_on", type: "TEXT" }] },
    ],
  },
  hospital: {
    schemaSql: `
      CREATE TABLE doctors (doctor_id INTEGER PRIMARY KEY, name TEXT NOT NULL, specialty TEXT NOT NULL, fee REAL NOT NULL);
      CREATE TABLE patients (patient_id INTEGER PRIMARY KEY, name TEXT NOT NULL, age INTEGER NOT NULL, city TEXT NOT NULL);
      CREATE TABLE appointments (appt_id INTEGER PRIMARY KEY, doctor_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, visit_date TEXT NOT NULL, status TEXT NOT NULL, FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id), FOREIGN KEY (patient_id) REFERENCES patients(patient_id));
    `,
    seedSql: `
      INSERT INTO doctors VALUES
        (1, 'Dr. Sen', 'Cardiology', 750),
        (2, 'Dr. Rao', 'Dermatology', 450),
        (3, 'Dr. Kapoor', 'Orthopedics', 600),
        (4, 'Dr. Bose', 'Pediatrics', 250);
      INSERT INTO patients VALUES
        (1, 'Sunita', 42, 'Mumbai'),
        (2, 'Rajesh', 35, 'Pune'),
        (3, 'Kavya', 28, 'Delhi');
      INSERT INTO appointments VALUES
        (1, 1, 1, date('now'), 'Scheduled'),
        (2, 2, 1, '2026-11-10', 'Completed'),
        (3, 1, 2, '2026-11-12', 'Completed'),
        (4, 3, 2, date('now'), 'Scheduled'),
        (5, 1, 1, '2026-11-14', 'Completed');
    `,
    tables: [
      { name: "doctors", columns: [{ name: "doctor_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "specialty", type: "TEXT" }, { name: "fee", type: "REAL" }] },
      { name: "patients", columns: [{ name: "patient_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "age", type: "INTEGER" }, { name: "city", type: "TEXT" }] },
      { name: "appointments", columns: [{ name: "appt_id", type: "INTEGER", key: "PK" }, { name: "doctor_id", type: "INTEGER", key: "FK" }, { name: "patient_id", type: "INTEGER", key: "FK" }, { name: "visit_date", type: "TEXT" }, { name: "status", type: "TEXT" }] },
    ],
  },
  food_delivery: {
    schemaSql: `
      CREATE TABLE restaurants (rest_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, rating REAL NOT NULL);
      CREATE TABLE riders (rider_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
      CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
      CREATE TABLE orders (order_id INTEGER PRIMARY KEY, rest_id INTEGER NOT NULL, rider_id INTEGER, cust_name TEXT NOT NULL, placed_at TEXT NOT NULL, delivered_at TEXT, amount REAL NOT NULL, status TEXT NOT NULL, FOREIGN KEY (rest_id) REFERENCES restaurants(rest_id), FOREIGN KEY (rider_id) REFERENCES riders(rider_id));
      CREATE TABLE rider_activity (rider_id INTEGER NOT NULL, active_date TEXT NOT NULL);
      CREATE INDEX idx_orders_status_placed ON orders(status, placed_at);
    `,
    seedSql: `
      INSERT INTO restaurants VALUES
        (1, 'Spice Hub', 'Mumbai', 4.5),
        (2, 'Biryani House', 'Pune', 4.3),
        (3, 'Pasta Street', 'Delhi', 4.1);
      INSERT INTO riders VALUES
        (1, 'Ravi', 'Mumbai'),
        (2, 'Suresh', 'Pune'),
        (3, 'Imran', 'Bengaluru');
      INSERT INTO customers VALUES
        (1, 'Tanya', 'Mumbai'),
        (2, 'Deepak', 'Jaipur');
      INSERT INTO orders VALUES
        (1, 1, 1, 'Tanya', '2025-05-10 19:00:00', '2025-05-10 19:28:00', 1250, 'Delivered'),
        (2, 1, 1, 'Tanya', '2025-05-10 19:00:00', '2025-05-10 19:28:00', 1250, 'Delivered'),
        (3, 1, 1, 'Aman', '2026-11-26 20:00:00', '2026-11-26 20:32:00', 1400, 'Delivered'),
        (4, 2, 2, 'Neha', '2026-11-27 13:00:00', '2026-11-27 13:25:00', 650, 'Delivered'),
        (5, 2, 2, 'Ritu', '2026-11-28 21:00:00', NULL, 890, 'Cancelled'),
        (6, 1, 1, 'Raj', '2026-11-29 12:00:00', '2026-11-29 12:22:00', 1100, 'Delivered'),
        (7, 1, 1, 'Kiran', '2026-11-30 14:00:00', NULL, 720, 'Placed'),
        (8, 1, 1, 'Pooja', '2026-11-30 14:15:00', '2026-11-30 14:40:00', 950, 'Delivered');
      INSERT INTO rider_activity VALUES
        (1, '2026-11-01'), (1, '2026-11-02'), (1, '2026-11-08'), (1, '2026-11-09'),
        (2, '2026-11-05'), (2, '2026-11-12');
    `,
    tables: [
      { name: "restaurants", columns: [{ name: "rest_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "city", type: "TEXT" }, { name: "rating", type: "REAL" }] },
      { name: "riders", columns: [{ name: "rider_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "city", type: "TEXT" }] },
      { name: "orders", columns: [{ name: "order_id", type: "INTEGER", key: "PK" }, { name: "rest_id", type: "INTEGER", key: "FK" }, { name: "rider_id", type: "INTEGER", key: "FK" }, { name: "cust_name", type: "TEXT" }, { name: "placed_at", type: "TEXT", key: "IDX" }, { name: "delivered_at", type: "TEXT" }, { name: "amount", type: "REAL" }, { name: "status", type: "TEXT", key: "IDX" }] },
      { name: "rider_activity", columns: [{ name: "rider_id", type: "INTEGER" }, { name: "active_date", type: "TEXT" }] },
    ],
  },
  employees: {
    schemaSql: `
      CREATE TABLE departments (dept_id INTEGER PRIMARY KEY, dept_name TEXT NOT NULL, location TEXT NOT NULL);
      CREATE TABLE employees (emp_id INTEGER PRIMARY KEY, name TEXT NOT NULL, salary REAL NOT NULL, dept_id INTEGER NOT NULL, manager_id INTEGER, hired_on TEXT NOT NULL, FOREIGN KEY (dept_id) REFERENCES departments(dept_id));
      CREATE TABLE order_status_events (event_id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, status TEXT NOT NULL, changed_at TEXT NOT NULL);
    `,
    seedSql: `
      INSERT INTO departments VALUES
        (1, 'Engineering', 'Bengaluru'),
        (2, 'Product', 'Mumbai'),
        (3, 'Design', 'Pune');
      INSERT INTO employees VALUES
        (1, 'Meena', 200000, 1, NULL, '2020-01-10'),
        (2, 'Ravi', 150000, 1, 1, '2021-03-15'),
        (3, 'Arun', 120000, 1, 2, '2022-06-01'),
        (4, 'Zoya', 120000, 1, 2, '2022-09-12'),
        (5, 'Ishaan', 95000, 1, 3, '2023-07-01'),
        (6, 'Kavita', 160000, 2, 1, '2021-08-19'),
        (7, 'Dev', 110000, 2, 6, '2023-02-14');
      INSERT INTO order_status_events VALUES
        (1, 501, 'Placed', '2026-11-29 10:00:00'),
        (2, 501, 'Preparing', '2026-11-29 10:05:00'),
        (3, 502, 'Placed', '2026-11-29 11:00:00'),
        (4, 502, 'Delivered', '2026-11-29 11:35:00');
    `,
    tables: [
      { name: "departments", columns: [{ name: "dept_id", type: "INTEGER", key: "PK" }, { name: "dept_name", type: "TEXT" }, { name: "location", type: "TEXT" }] },
      { name: "employees", columns: [{ name: "emp_id", type: "INTEGER", key: "PK" }, { name: "name", type: "TEXT" }, { name: "salary", type: "REAL" }, { name: "dept_id", type: "INTEGER", key: "FK" }, { name: "manager_id", type: "INTEGER" }, { name: "hired_on", type: "TEXT" }] },
      { name: "order_status_events", columns: [{ name: "event_id", type: "INTEGER", key: "PK" }, { name: "order_id", type: "INTEGER" }, { name: "status", type: "TEXT" }, { name: "changed_at", type: "TEXT" }] },
    ],
  },
};

// SQLite-safe solution overrides for Postgres/MySQL-specific syntax or DML/DDL questions
const SQLITE_SOLUTIONS = {
  "SQL-006": "SELECT 'Rider: ' || name || ' (' || city || ')' AS rider_label FROM riders;",
  "SQL-012": "SELECT name, species, birth_date FROM animals WHERE birth_date >= date('now', '-90 days');",
  "SQL-023": "SELECT d.doctor_id, d.name, d.specialty, COUNT(*) AS appts FROM doctors d JOIN appointments a ON a.doctor_id = d.doctor_id GROUP BY d.doctor_id, d.name, d.specialty HAVING COUNT(*) >= 1;",
  "SQL-033": "SELECT r.rider_id, r.name, r.city, COUNT(*) AS delivered FROM riders r JOIN orders o ON o.rider_id = r.rider_id WHERE o.status = 'Delivered' AND o.delivered_at >= '2026-11-20' GROUP BY r.rider_id, r.name, r.city HAVING COUNT(*) >= 1;",
  "SQL-040": "SELECT p.patient_id, p.name FROM patients p WHERE EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = p.patient_id AND a.visit_date = date('now'));",
  "SQL-041": "WITH monthly AS (SELECT strftime('%Y-%m', delivered_at) AS month, SUM(amount) AS revenue FROM orders WHERE status = 'Delivered' GROUP BY 1) SELECT month, revenue FROM monthly ORDER BY month DESC LIMIT 6;",
  "SQL-045": "WITH base AS (SELECT r.rider_id, r.name, o.order_id, o.amount, o.status, o.placed_at, o.delivered_at FROM riders r LEFT JOIN orders o ON o.rider_id = r.rider_id), agg AS (SELECT rider_id, name, COUNT(order_id) AS orders, SUM(CASE WHEN status = 'Delivered' THEN amount * 0.10 ELSE 0 END) AS earnings, AVG(CASE WHEN status = 'Delivered' THEN (julianday(delivered_at) - julianday(placed_at)) * 1440.0 END) AS avg_minutes, AVG(CASE WHEN status = 'Cancelled' THEN 1.0 ELSE 0.0 END) AS cancel_rate FROM base GROUP BY rider_id, name) SELECT * FROM agg WHERE orders >= 1 ORDER BY earnings DESC;",
  "SQL-056": "WITH monthly AS (SELECT strftime('%Y-%m', delivered_at) AS month, SUM(amount) AS revenue FROM orders WHERE status = 'Delivered' GROUP BY 1) SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev_month, ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month)) / NULLIF(LAG(revenue) OVER (ORDER BY month), 0), 2) AS growth_pct FROM monthly ORDER BY month;",
  "SQL-059": "WITH d AS (SELECT rider_id, active_date, LEAD(active_date) OVER (PARTITION BY rider_id ORDER BY active_date) AS next_day FROM rider_activity) SELECT rider_id, active_date AS gap_start, next_day AS gap_end, CAST(julianday(next_day) - julianday(active_date) AS INTEGER) AS gap_days FROM d WHERE (julianday(next_day) - julianday(active_date)) > 3 ORDER BY rider_id, gap_start;",
  "SQL-061": "SELECT e.enclosure_id, e.name, e.capacity, COUNT(a.animal_id) AS current_count FROM enclosures e LEFT JOIN animals a ON a.enclosure_id = e.enclosure_id GROUP BY e.enclosure_id, e.name, e.capacity HAVING COUNT(a.animal_id) < e.capacity;",
  "SQL-062": "SELECT car_id, model, price AS old_price, MIN(price * 1.05, 2000000) AS new_price FROM cars WHERE stock < 3;",
  "SQL-063": "SELECT order_id FROM (SELECT order_id, ROW_NUMBER() OVER (PARTITION BY rest_id, cust_name, placed_at ORDER BY order_id) AS rn FROM orders) t WHERE rn > 1;",
  "SQL-064": "SELECT b.bus_id, b.reg_no, b.depot, COUNT(tr.trip_id) AS trips_run FROM buses b LEFT JOIN trips tr ON tr.bus_id = b.bus_id GROUP BY b.bus_id, b.reg_no, b.depot;",
  "SQL-065": "SELECT COUNT(*) AS total_borrowings, SUM(CASE WHEN returned_on IS NULL THEN 1 ELSE 0 END) AS active_borrowings FROM borrowings;",
  "SQL-066": "SELECT trip_id, seat_no, COUNT(*) AS bookings FROM tickets GROUP BY trip_id, seat_no;",
  "SQL-067": "SELECT a.animal_id, a.name, COUNT(f.feed_id) AS feeding_count FROM animals a LEFT JOIN feedings f ON f.animal_id = a.animal_id GROUP BY a.animal_id, a.name;",
  "SQL-068": "SELECT doctor_id, name, fee FROM doctors WHERE fee > 0 ORDER BY fee DESC;",
  "SQL-069": "SELECT name FROM customers WHERE city = 'Mumbai' AND joined_at > '2025-01-01' ORDER BY joined_at DESC LIMIT 20;",
  "SQL-070": "SELECT order_id, amount, placed_at FROM orders WHERE status = 'Delivered' AND placed_at >= '2025-01-01' AND placed_at < '2026-01-01' ORDER BY amount DESC;",
  "SQL-071": "SELECT order_id, rest_id, placed_at, status FROM orders WHERE status IN ('Placed', 'Preparing') AND rest_id = 1;",
  "SQL-072": "SELECT order_id, cust_name, amount, placed_at FROM orders WHERE (placed_at < '2026-11-30 14:15:00') OR (placed_at = '2026-11-30 14:15:00' AND order_id < 8) ORDER BY placed_at DESC, order_id DESC LIMIT 5;",
  "SQL-073": "SELECT a1.doctor_id, a1.visit_date, COUNT(*) AS appts_on_day FROM appointments a1 WHERE a1.status <> 'Cancelled' GROUP BY a1.doctor_id, a1.visit_date;",
  "SQL-074": "SELECT car_id, model, stock FROM cars WHERE stock >= 1 ORDER BY stock ASC;",
  "SQL-075": "WITH morning AS (SELECT DISTINCT f.animal_id FROM feedings f JOIN keepers k ON k.keeper_id = f.keeper_id WHERE k.shift = 'Morning'), evening AS (SELECT DISTINCT f.animal_id FROM feedings f JOIN keepers k ON k.keeper_id = f.keeper_id WHERE k.shift = 'Evening') SELECT animal_id FROM morning UNION SELECT animal_id FROM evening EXCEPT SELECT animal_id FROM (SELECT animal_id FROM morning INTERSECT SELECT animal_id FROM evening);",
  "SQL-076": "WITH ranked AS (SELECT event_id, order_id, status, changed_at, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY changed_at DESC, event_id DESC) AS rn FROM order_status_events) SELECT event_id, order_id, status, changed_at FROM ranked WHERE rn = 1;",
  "SQL-078": "WITH RECURSIVE days(day) AS (SELECT date('2026-11-25') UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < date('2026-11-30')) SELECT d.day AS order_day, COUNT(o.order_id) AS total_orders, COALESCE(SUM(o.amount), 0) AS revenue FROM days d LEFT JOIN orders o ON date(o.placed_at) = d.day AND o.status = 'Delivered' GROUP BY d.day ORDER BY d.day;",
  "SQL-079": "WITH ranked AS (SELECT p.patient_id, p.name, a.visit_date, a.status, ROW_NUMBER() OVER (PARTITION BY p.patient_id ORDER BY a.visit_date DESC) AS rn FROM patients p LEFT JOIN appointments a ON a.patient_id = p.patient_id) SELECT patient_id, name, visit_date, status FROM ranked WHERE rn <= 2;",
  "SQL-080": "SELECT c.brand, c.model, SUM(s.amount) AS revenue FROM sales s JOIN cars c ON c.car_id = s.car_id GROUP BY c.brand, c.model UNION ALL SELECT c.brand, 'BRAND SUBTOTAL', SUM(s.amount) FROM sales s JOIN cars c ON c.car_id = s.car_id GROUP BY c.brand UNION ALL SELECT 'ALL BRANDS', 'GRAND TOTAL', SUM(s.amount) FROM sales s;"
};

// Map DBMS questions to the 5 supported simulator categories
function mapDbmsCategory(topic, title) {
  const t = (topic + " " + title).toLowerCase();
  if (t.includes("lock") || t.includes("deadlock")) return "LOCKS";
  if (t.includes("isolation") || t.includes("mvcc") || t.includes("phantom") || t.includes("skew")) return "ISOLATION";
  if (t.includes("normal") || t.includes("er ") || t.includes("algebra") || t.includes("key")) return "NORMALIZATION";
  if (t.includes("index") || t.includes("partition") || t.includes("lsm") || t.includes("columnar") || t.includes("vector") || t.includes("b+")) return "INDEXING";
  return "TRANSACTIONS";
}

function defaultParamsForCategory(cat) {
  switch (cat) {
    case "TRANSACTIONS": return { useTransaction: false, crashAtStep: "AFTER_DEBIT" };
    case "INDEXING": return { tableRows: 1000000, hasIndex: true, isCoveringIndex: false };
    case "NORMALIZATION": return { targetForm: "3NF" };
    case "ISOLATION": return { isolationLevel: "READ_COMMITTED" };
    case "LOCKS": return { txALock: "EXCLUSIVE", txBLock: "EXCLUSIVE", reverseOrderDeadlock: false };
  }
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  const bank = JSON.parse(fs.readFileSync(BANK_PATH, "utf-8"));
  const sqlList = bank.sql.questions;
  const dbmsList = bank.dbms.questions;

  // 1. Validate all 80 SQL challenges in in-memory SQLite first!
  const preparedSql = [];
  for (const q of sqlList) {
    const schema = SQLITE_SCHEMAS[q.schema];
    const sol = SQLITE_SOLUTIONS[q.id] || q.solution;
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(schema.schemaSql);
      db.exec(schema.seedSql);
      const rows = db.prepare(sol).all();
      if (!Array.isArray(rows)) throw new Error("Not array");
    } catch (err) {
      throw new Error(`SQL validation failed for ${q.id} (${q.title}): ${err.message}\nSQL: ${sol}`);
    } finally {
      db.close();
    }

    const slug = `${q.id.toLowerCase()}-${slugify(q.title)}`.slice(0, 72);
    const description =
      `${q.statement}\n\n` +
      `**Follow-up variants to try:**\n` +
      q.variants.map((v) => `- ${v}`).join("\n");

    preparedSql.push({
      slug,
      title: `${q.id} · ${q.title}`,
      difficulty: q.level.toUpperCase(),
      topic: q.topic,
      description,
      schemaSql: schema.schemaSql.trim(),
      seedSql: schema.seedSql.trim(),
      solutionSql: sol.trim(),
      orderSensitive: /ORDER BY/i.test(sol),
      performanceHint: q.notes,
      expectedTablesJson: schema.tables,
    });
  }
  console.log(`Validated all ${preparedSql.length} SQL challenges in SQLite (:memory:)!`);

  // 2. Prepare all 50 DBMS scenarios
  const preparedDbms = dbmsList.map((q) => {
    const cat = mapDbmsCategory(q.topic, q.title);
    const slug = `${q.id.toLowerCase()}-${slugify(q.title)}`.slice(0, 72);
    const conceptNotes = [
      `Topic: ${q.topic} | Pattern: ${q.pattern}`,
      "",
      "Key Answer Points:",
      ...q.answer_points.map((a) => `• ${a}`),
      "",
      "Follow-up Variants:",
      ...q.variants.map((v) => `• ${v}`),
      ...(q.diagram ? ["", "Mermaid Diagram:", "```mermaid", q.diagram, "```"] : []),
    ].join("\n");

    return {
      slug,
      title: `${q.id} · ${q.title}`,
      category: cat,
      difficulty: q.level.toUpperCase(),
      summary: `${q.topic}: ${q.pattern}`,
      conceptNotes,
      scenarioPrompt: q.statement,
      simulationConfigJson: { defaultParams: defaultParamsForCategory(cat) },
      questionsJson: {
        prompt: `Which statement best captures the core principle of "${q.title}"?`,
        correctOptionId: "opt-1",
        options: [
          {
            id: "opt-1",
            label: q.answer_points[0],
            explanation: `Correct! ${q.answer_points[1] || q.pattern}`,
          },
          {
            id: "opt-2",
            label: "Ignoring constraints and relying solely on application-level checks without database guarantees.",
            explanation: "Incorrect. Application-only checks break under concurrency, crashes, or multiple writers.",
          },
          {
            id: "opt-3",
            label: "Adding indexes on every column and running full table locks for every read query.",
            explanation: "Incorrect. Over-indexing hurts write throughput and global read locks destroy concurrency.",
          },
        ],
      },
    };
  });

  // 3. Upsert into PostgreSQL via Prisma
  const prisma = getPrismaClient();
  try {
    for (const item of preparedSql) {
      await prisma.sqlChallenge.upsert({
        where: { slug: item.slug },
        create: { ...item, isPublished: true },
        update: {
          title: item.title,
          difficulty: item.difficulty,
          topic: item.topic,
          description: item.description,
          schemaSql: item.schemaSql,
          seedSql: item.seedSql,
          solutionSql: item.solutionSql,
          orderSensitive: item.orderSensitive,
          performanceHint: item.performanceHint,
          expectedTablesJson: item.expectedTablesJson,
          isPublished: true,
        },
      });
    }

    for (const item of preparedDbms) {
      await prisma.dbmsScenario.upsert({
        where: { slug: item.slug },
        create: { ...item, isPublished: true },
        update: {
          title: item.title,
          category: item.category,
          difficulty: item.difficulty,
          summary: item.summary,
          conceptNotes: item.conceptNotes,
          scenarioPrompt: item.scenarioPrompt,
          simulationConfigJson: item.simulationConfigJson,
          questionsJson: item.questionsJson,
          isPublished: true,
        },
      });
    }

    const sqlCount = await prisma.sqlChallenge.count({ where: { isPublished: true } });
    const dbmsCount = await prisma.dbmsScenario.count({ where: { isPublished: true } });
    console.log(`PostgreSQL seeded! Published sqlChallenge=${sqlCount}, dbmsScenario=${dbmsCount}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
