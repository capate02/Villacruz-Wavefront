require("dotenv").config();

const mysql = require("mysql2/promise");
const fs = require("node:fs");

const databaseSslEnabled = process.env.DB_SSL === "true" ||
    (process.env.NODE_ENV === "production" && !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost"));
const databaseSslCa = String(process.env.DB_SSL_CA || "").trim();

const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "wavefront_villacruz",
    ...(databaseSslEnabled ? {
        ssl: {
            rejectUnauthorized: true,
            ...(databaseSslCa ? { ca: databaseSslCa.includes("-----BEGIN") ? databaseSslCa.replace(/\\n/g, "\n") : fs.readFileSync(databaseSslCa, "utf8") } : {})
        }
    } : {}),
    dateStrings: ["DATE"],
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0
});

module.exports = db;
