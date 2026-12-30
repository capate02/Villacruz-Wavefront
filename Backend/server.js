
require("dotenv").config();

const http = require("node:http");
const { URL } = require("node:url");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const db = require("./db");
const { listWavefrontOffers, findWavefrontOffer } = require("./offers");
const { createInformationResponse } = require("./resort-information");
const { getVillaCruzSection } = require("./villa-cruz-customer");
const publicContentCatalog = require("./resort-content-catalog");

const PORT = Number(process.env.PORT || 5000);
const frontendRoot = path.resolve(__dirname, "..", "Frontend");
const verificationResendCooldowns = new Map();
const VERIFICATION_RESEND_COOLDOWN_MS = 30_000;
const reviewCategories = new Set(["beach", "rooms", "activities", "staff", "events"]);
let reviewTableReady = null;
let villaCruzCatalogReady = null;
let customerTablesReady = null;
let staffTablesReady = null;
let reportTablesReady = null;
let notificationTablesReady = null;
let roomInventoryReady = null;
let publicContentReady = null;
let adminSettingsReady = null;
let adminAuditReady = null;

const villaCruzOffers = [
    { name: "Family Room", price: 10000, unit: "day", max: 15, goodFor: "Good for 10 guests, maximum 15", code: "VC-FAMILY", image: 42 },
    { name: "Villa", price: 2500, unit: "day", max: 4, goodFor: "Good for 2 guests, maximum 4", code: "VC-VILLA", image: 34 },
    { name: "Function Hall Room (good for 2, max 4)", price: 2500, unit: "day", max: 4, goodFor: "Good for 2 guests, maximum 4", code: "VC-FH-2P", image: 57 },
    { name: "Function Hall Room (good for 4, max 8)", price: 6500, unit: "day", max: 8, goodFor: "Good for 4 guests, maximum 8", code: "VC-FH-4P", image: 57 },
    { name: "Eco House", price: 2500, unit: "day", max: 4, goodFor: "Good for 2 guests, maximum 4", code: "VC-ECO", image: 43 },
    { name: "Spa Room (good for 2, max 3)", price: 2000, unit: "day", max: 3, goodFor: "Good for 2 guests, maximum 3", code: "VC-SPA-2P", image: 33 },
    { name: "Spa Room (good for 4, max 6)", price: 5000, unit: "day", max: 6, goodFor: "Good for 4 guests, maximum 6", code: "VC-SPA-4P", image: 33 },
    { name: "Spa Room (good for 8, max 15)", price: 10000, unit: "day", max: 15, goodFor: "Good for 8 guests, maximum 15", code: "VC-SPA-8P", image: 33 },
    { name: "Overnight Cottage", price: 1800, unit: "night", max: 3, goodFor: "Good for 2–3 guests", code: "VC-OVERNIGHT", image: 1 },
    { name: "Day Rent Cottage — Big", price: 1200, unit: "day", max: null, goodFor: "Day rental · guest limit to be confirmed", code: "VC-DAY-BIG", image: 11 },
    { name: "Day Rent Cottage — Small", price: 800, unit: "day", max: null, goodFor: "Day rental · guest limit to be confirmed", code: "VC-DAY-SMALL", image: 42 },
    { name: "Day Rent Cottage — Nipa Hut", price: 1200, unit: "day", max: null, goodFor: "Day rental · guest limit to be confirmed", code: "VC-NIPA-HUT", image: 52 }
];

async function ensureVillaCruzCatalog() {
    if (!villaCruzCatalogReady) {
        villaCruzCatalogReady = (async () => {
            const connection = await db.getConnection();
            try {
                await connection.beginTransaction();
                const [resorts] = await connection.execute(
                    "SELECT resort_id FROM resorts WHERE resort_code = 'villa_cruz' AND is_active = TRUE LIMIT 1 FOR UPDATE"
                );
                if (!resorts.length) throw new Error("Villa Cruz is missing from the resort catalog.");
                const resortId = resorts[0].resort_id;
                await connection.execute(
                    "UPDATE resorts SET entrance_fee_per_guest = 250, entrance_fee_child = 250 WHERE resort_id = ?",
                    [resortId]
                );

                for (const offer of villaCruzOffers) {
                    const imagePath = `assets/gallery/${offer.image}.jpg`;
                    const description = `${offer.goodFor}. Rate: ₱${offer.price.toLocaleString("en-PH")} per ${offer.unit}.`;
                    const [matches] = await connection.execute(
                        `SELECT room_type_id FROM room_types
                         WHERE resort_id = ? AND room_name = ? AND max_guests <=> ?
                         ORDER BY room_type_id LIMIT 1 FOR UPDATE`,
                        [resortId, offer.name, offer.max]
                    );
                    let roomTypeId;
                    if (matches.length) {
                        roomTypeId = matches[0].room_type_id;
                    } else {
                        const [result] = await connection.execute(
                            `INSERT INTO room_types
                                (resort_id, room_name, description, bed_info, max_guests, area_sqm, view_label,
                                 amenities, image_path, price_per_night, rate_unit, is_active)
                             VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, TRUE)`,
                            [resortId, offer.name, description, offer.unit === "night" ? "Overnight cottage" : "Day rental",
                                offer.max, offer.goodFor,
                                JSON.stringify([offer.unit === "night" ? "Overnight stay" : "Day rental", "Villa Cruz Nature’s Resort"]),
                                imagePath, offer.price, offer.unit]
                        );
                        roomTypeId = result.insertId;
                    }

                }
                await connection.commit();
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        })().catch(error => {
            villaCruzCatalogReady = null;
            throw error;
        });
    }
    await villaCruzCatalogReady;
}

const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS ||
        "http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:5500,http://localhost:5500")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean)
);

function isSameOriginRequest(origin, req) {
    if (!origin) return false;
    try {
        const parsedOrigin = new URL(origin);
        const requestHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
            .split(",")[0]
            .trim()
            .toLowerCase();
        return ["http:", "https:"].includes(parsedOrigin.protocol) &&
            parsedOrigin.host.toLowerCase() === requestHost;
    } catch {
        return false;
    }
}

async function serveFrontendFile(req, res, url) {
    let pathname;
    try {
        pathname = decodeURIComponent(url.pathname);
    } catch {
        return sendJson(res, 400, { message: "Invalid URL path." });
    }

    if (pathname.includes("\0")) return sendJson(res, 400, { message: "Invalid URL path." });
    const relativePath = pathname === "/" ? "login.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(frontendRoot, relativePath);
    const frontendPrefix = frontendRoot.endsWith(path.sep) ? frontendRoot : `${frontendRoot}${path.sep}`;
    if (filePath !== frontendRoot && !filePath.startsWith(frontendPrefix)) {
        return sendJson(res, 403, { message: "File access is not allowed." });
    }

    let fileStats;
    try {
        fileStats = await fs.promises.stat(filePath);
    } catch {
        return sendJson(res, 404, { message: "Page or asset not found." });
    }
    if (!fileStats.isFile()) return sendJson(res, 404, { message: "Page or asset not found." });

    const contentTypes = {
        ".css": "text/css; charset=utf-8",
        ".gif": "image/gif",
        ".html": "text/html; charset=utf-8",
        ".ico": "image/x-icon",
        ".jpeg": "image/jpeg",
        ".jpg": "image/jpeg",
        ".js": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
        ".woff": "font/woff",
        ".woff2": "font/woff2"
    };
    const extension = path.extname(filePath).toLowerCase();
    const staticAssetExtensions = [".gif", ".ico", ".jpeg", ".jpg", ".png", ".svg", ".webp", ".woff", ".woff2"];
    const cacheControl = staticAssetExtensions.includes(extension)
        ? "public, max-age=604800, stale-while-revalidate=86400"
        : [".css", ".js"].includes(extension)
            ? "public, max-age=300, stale-while-revalidate=86400"
            : "no-cache";
    res.writeHead(200, {
        "Content-Type": contentTypes[extension] || "application/octet-stream",
        "Content-Length": fileStats.size,
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Frame-Options": "SAMEORIGIN"
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
}

const smtpConfigured =
    Boolean(process.env.SMTP_HOST) &&
    Boolean(process.env.SMTP_USER) &&
    Boolean(process.env.SMTP_PASS);

const mailer = smtpConfigured
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    })
    : null;

function sendJson(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
    });

    res.end(JSON.stringify(data));
}

function httpError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function readJson(req) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;

        if (size > 20_000) {
            throw httpError("Request is too large.", 413);
        }

        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw httpError("Please send valid JSON.");
    }
}

async function readRawBody(req, maxBytes = 1_000_000) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) throw httpError("Webhook request is too large.", 413);
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

function getPayMongoSecretKey() {
    const secretKey = String(process.env.PAYMONGO_SECRET_KEY || "").trim();
    if (!/^sk_(test|live)_[^\s]+$/.test(secretKey)) {
        throw httpError("GCash checkout is not configured. Add PAYMONGO_SECRET_KEY in Backend/.env.", 503);
    }
    return secretKey;
}

function getPayMongoWebhookSecret() {
    const secret = String(process.env.PAYMONGO_WEBHOOK_SECRET || "").trim();
    if (!secret) throw httpError("PayMongo webhook is not configured.", 503);
    return secret;
}

function getFrontendBaseUrl(req) {
    let configured = String(process.env.APP_BASE_URL || "").trim();
    if (!configured && (allowedOrigins.has(req.headers.origin) || isSameOriginRequest(req.headers.origin, req))) {
        configured = req.headers.origin;
    }
    if (!configured) throw httpError("Set APP_BASE_URL in Backend/.env so PayMongo can return to the customer site.", 503);
    let baseUrl;
    try { baseUrl = new URL(configured); }
    catch { throw httpError("APP_BASE_URL must be a valid http or https URL.", 503); }
    if (!["http:", "https:"].includes(baseUrl.protocol) || baseUrl.username || baseUrl.password) {
        throw httpError("APP_BASE_URL must be a valid http or https URL.", 503);
    }
    if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
        throw httpError("APP_BASE_URL must use HTTPS in production.", 503);
    }
    return baseUrl.origin;
}

async function payMongoRequest(method, endpoint, payload) {
    const secretKey = getPayMongoSecretKey();
    const response = await fetch("https://api.paymongo.com" + endpoint, {
        method,
        headers: {
            Authorization: "Basic " + Buffer.from(secretKey + ":").toString("base64"),
            Accept: "application/json",
            "Content-Type": "application/json"
        },
        ...(payload ? { body: JSON.stringify(payload) } : {})
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
}

async function createPayMongoCheckout(req, reservation, roomName, userId, resortCode) {
    const baseUrl = getFrontendBaseUrl(req);
    const clientFolder = resortCode === "wavefront" ? "Wavefront" : "Villacruz";
    const returnUrl = new URL("/Client/" + clientFolder + "/reservations.html", baseUrl);
    const successUrl = new URL(returnUrl);
    successUrl.searchParams.set("payment", "returned");
    successUrl.searchParams.set("reference", reservation.reservationCode);
    const cancelUrl = new URL(returnUrl);
    cancelUrl.searchParams.set("payment", "cancelled");
    cancelUrl.searchParams.set("reference", reservation.reservationCode);
    const amountInCents = Math.round(reservation.amountDue * 100);
    if (!Number.isSafeInteger(amountInCents) || amountInCents < 100) throw httpError("The GCash payment amount is invalid.", 400);
    const [customers] = await db.execute(
        "SELECT full_name, email FROM users WHERE user_id = ? AND account_status = 'active' LIMIT 1",
        [userId]
    );
    if (!customers.length) throw httpError("Your customer account could not be found.", 404);
    const result = await payMongoRequest("POST", "/v2/checkout_sessions", {
        data: { attributes: {
            line_items: [{
                name: roomName + " reservation deposit/payment",
                amount: amountInCents,
                currency: "PHP",
                quantity: 1
            }],
            payment_method_types: ["gcash"],
            success_url: successUrl.toString(),
            cancel_url: cancelUrl.toString(),
            reference_number: reservation.reservationCode,
            send_email_receipt: true,
            billing: { name: customers[0].full_name, email: customers[0].email },
            metadata: {
                reservation_code: reservation.reservationCode,
                resort_code: resortCode,
                payment_option: reservation.paymentOption
            }
        } }
    });
    const session = result.data?.data;
    const checkoutUrl = session?.attributes?.checkout_url;
    if (!result.ok || !session?.id || !checkoutUrl) {
        console.error("PayMongo checkout creation failed with HTTP", result.status);
        throw httpError("PayMongo could not start GCash checkout. Please try again.", 502);
    }
    let parsedCheckoutUrl;
    try { parsedCheckoutUrl = new URL(checkoutUrl); }
    catch { throw httpError("PayMongo returned an invalid checkout link.", 502); }
    if (parsedCheckoutUrl.protocol !== "https:" || parsedCheckoutUrl.hostname !== "checkout.paymongo.com") {
        throw httpError("PayMongo returned an untrusted checkout link.", 502);
    }
    return { id: session.id, url: parsedCheckoutUrl.toString() };
}

function verifyPayMongoSignature(rawBody, signatureHeader, webhookSecret, livemode) {
    const parts = Object.fromEntries(String(signatureHeader || "")
        .split(",")
        .map(part => part.trim().split(/=(.*)/s).slice(0, 2))
        .filter(part => part.length === 2));
    const timestamp = parts.t;
    const signature = livemode ? parts.li : parts.te;
    if (!timestamp || !/^[a-f0-9]{64}$/i.test(signature || "")) return false;
    const expected = crypto.createHmac("sha256", webhookSecret)
        .update(timestamp + ".").update(rawBody).digest();
    const supplied = Buffer.from(signature, "hex");
    return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

function unwrapPayMongoEvent(payload) {
    const root = payload?.data || {};
    const attributes = root.attributes || {};
    const eventType = attributes.type || root.type || payload?.type || payload?.event_type;
    const session = attributes.data || root.data || payload?.resource_data || null;
    return {
        eventType,
        livemode: attributes.livemode ?? root.livemode ?? false,
        session,
        sessionAttributes: session?.attributes || session || {}
    };
}

function getPaidPayMongoPayment(sessionAttributes) {
    const payments = Array.isArray(sessionAttributes.payments) ? sessionAttributes.payments : [];
    return payments.find(payment => (payment.attributes || payment).status === "paid") || null;
}

function getPayMongoNetAmountCents(payment) {
    const attributes = payment?.attributes || payment || {};
    const netAmount = Number(attributes.net_amount);
    if (Number.isSafeInteger(netAmount)) return netAmount;
    const amount = Number(attributes.amount);
    const fee = Number(attributes.fee || 0);
    return Number.isSafeInteger(amount) && Number.isSafeInteger(fee) ? amount - fee : NaN;
}

async function recordPaidPayMongoSession(session, payment) {
    const sessionId = String(session?.id || "");
    const sessionAttributes = session?.attributes || session || {};
    const reservationCode = String(sessionAttributes.reference_number || sessionAttributes.metadata?.reservation_code || "");
    if (!sessionId.startsWith("cs_") || !payment || !reservationCode) return { matched: false };
    const paymentAttributes = payment.attributes || payment;
    const paymentId = String(payment.id || "");
    const currency = String(paymentAttributes.currency || "").toUpperCase();
    const paidNetAmount = getPayMongoNetAmountCents(payment);
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            `SELECT payment.payment_id, payment.amount, payment.status AS payment_status,
                    payment.reference_number, reservation.reservation_id,
                    reservation.reservation_code, reservation.status AS reservation_status,
                    reservation.total_amount, reservation.hold_expires_at,
                    (reservation.hold_expires_at IS NOT NULL AND reservation.hold_expires_at > NOW()) AS hold_active
             FROM payments payment
             INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
             WHERE payment.payment_method = 'gcash'
               AND (payment.reference_number = ? OR reservation.reservation_code = ?)
             ORDER BY payment.payment_id DESC
             LIMIT 1 FOR UPDATE`,
            [sessionId, reservationCode]
        );
        const record = rows[0];
        if (!record || record.reservation_code !== reservationCode) {
            await connection.commit();
            return { matched: false };
        }
        if (record.payment_status === "verified" && record.reservation_status === "confirmed") {
            await connection.commit();
            return { matched: true, duplicate: true };
        }
        const expectedCents = Math.round(Number(record.amount) * 100);
        const canAutoConfirm = currency === "PHP" && paidNetAmount === expectedCents &&
            record.reservation_status === "pending_payment" && Number(record.hold_active) === 1;
        const providerReference = paymentId || sessionId;
        if (canAutoConfirm) {
            await connection.execute(
                `UPDATE payments SET status = 'verified', reference_number = ?, verified_at = NOW()
                 WHERE payment_id = ?`,
                [providerReference, record.payment_id]
            );
            await connection.execute(
                `UPDATE reservations
                 SET status = 'confirmed', amount_paid = ?,
                     balance_due = GREATEST(0, total_amount - ?), hold_expires_at = NULL
                 WHERE reservation_id = ?`,
                [record.amount, record.amount, record.reservation_id]
            );
            await connection.commit();
            return { matched: true, confirmed: true };
        }
        // Keep valid but late or mismatched payments visible for resort staff to review.
        await connection.execute(
            `UPDATE payments SET status = 'pending', reference_number = ? WHERE payment_id = ?`,
            [providerReference, record.payment_id]
        );
        await connection.execute(
            `UPDATE reservations SET status = 'pending_verification', hold_expires_at = NULL
             WHERE reservation_id = ?`,
            [record.reservation_id]
        );
        await connection.commit();
        console.warn("A paid PayMongo reservation requires staff review:", record.reservation_code);
        return { matched: true, confirmed: false, reviewRequired: true };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function handlePayMongoWebhook(req, res) {
    const rawBody = await readRawBody(req);
    const webhookSecret = getPayMongoWebhookSecret();
    let payload;
    try { payload = JSON.parse(rawBody.toString("utf8")); }
    catch { return sendJson(res, 400, { message: "Invalid webhook payload." }); }
    const event = unwrapPayMongoEvent(payload);
    if (!verifyPayMongoSignature(rawBody, req.headers["paymongo-signature"], webhookSecret, Boolean(event.livemode))) {
        return sendJson(res, 401, { message: "Invalid PayMongo webhook signature." });
    }
    if (event.eventType !== "checkout_session.payment.paid") return sendJson(res, 200, { received: true });
    const payment = getPaidPayMongoPayment(event.sessionAttributes);
    if (!payment) return sendJson(res, 200, { received: true, processed: false });
    const result = await recordPaidPayMongoSession(event.session, payment);
    return sendJson(res, 200, { received: true, ...result });
}

async function expireCheckoutSession(sessionId) {
    return payMongoRequest("POST", "/v2/checkout_sessions/" + encodeURIComponent(sessionId) + "/expire");
}

async function releaseExpiredPayMongoReservation(reservationId, paymentId) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(
            `UPDATE reservations SET status = 'expired', hold_expires_at = NULL
             WHERE reservation_id = ? AND status = 'pending_payment'`,
            [reservationId]
        );
        await connection.execute(
            `UPDATE payments SET status = 'rejected' WHERE payment_id = ? AND status = 'pending'`,
            [paymentId]
        );
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function expireStalePayMongoReservations() {
    const [rows] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code,
                payment.payment_id, payment.reference_number AS session_id
         FROM reservations reservation
         INNER JOIN payments payment ON payment.payment_id = (
             SELECT latest.payment_id FROM payments latest
             WHERE latest.reservation_id = reservation.reservation_id
             ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
         )
         WHERE reservation.status = 'pending_payment'
           AND reservation.hold_expires_at <= NOW()
           AND payment.payment_method = 'gcash' AND payment.status = 'pending'
         ORDER BY reservation.hold_expires_at LIMIT 50`
    );
    for (const row of rows) {
        const sessionId = String(row.session_id || "");
        if (!sessionId.startsWith("cs_")) {
            await releaseExpiredPayMongoReservation(row.reservation_id, row.payment_id);
            continue;
        }
        try {
            const expired = await expireCheckoutSession(sessionId);
            if (expired.ok) {
                await releaseExpiredPayMongoReservation(row.reservation_id, row.payment_id);
                continue;
            }
            const retrieved = await payMongoRequest("GET", "/v2/checkout_sessions/" + encodeURIComponent(sessionId));
            const session = retrieved.data?.data;
            const attributes = session?.attributes || {};
            const paidPayment = getPaidPayMongoPayment(attributes);
            if (retrieved.ok && paidPayment) {
                await recordPaidPayMongoSession(session, paidPayment);
            } else if (retrieved.ok && attributes.status === "expired") {
                await releaseExpiredPayMongoReservation(row.reservation_id, row.payment_id);
            } else {
                await db.execute(
                    `UPDATE reservations SET hold_expires_at = DATE_ADD(NOW(), INTERVAL 10 MINUTE)
                     WHERE reservation_id = ? AND status = 'pending_payment'`,
                    [row.reservation_id]
                );
            }
        } catch (error) {
            console.error("Could not expire a stale PayMongo checkout:", error.message);
        }
    }
}
function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

function matchesSignupCode(candidate, expected, minimumLength = 32) {
    if (typeof expected !== "string" || expected.length < minimumLength) {
        return false;
    }

    const candidateBytes = Buffer.from(String(candidate || ""), "utf8");
    const expectedBytes = Buffer.from(expected, "utf8");

    return candidateBytes.length === expectedBytes.length &&
        crypto.timingSafeEqual(candidateBytes, expectedBytes);
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function sendVerificationEmail(email, fullName, code) {
    const isDevelopment = process.env.NODE_ENV !== "production";

    if (!mailer) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("Email service is not configured.");
        }

        // Local development only. Never expose codes this way in production.
        console.log(`[DEV ONLY] Verification code for ${email}: ${code}`);
        return;
    }

    await mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: "Verify your Wavefront & Villa Cruz account",
        text:
            `Hello ${fullName},\n\n` +
            `Your email verification code is: ${code}\n` +
            `This code expires in 10 minutes.\n\n` +
            "If you did not create this account, you can ignore this email.",
        html:
            `<p>Hello ${escapeHtml(fullName)},</p>` +
            "<p>Use this code to verify your account:</p>" +
            `<h2 style="letter-spacing:5px">${code}</h2>` +
            "<p>This code expires in 10 minutes.</p>"
    });

    // In local development, make the code available in the terminal even when
    // SMTP accepts the message but Gmail does not deliver it to the inbox.
    if (isDevelopment) {
        console.log(`[DEV ONLY] Verification code for ${email}: ${code}`);
    }
}

async function registerCustomer(body) {
    const fullName = String(body.fullName || "").trim();
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    const confirmPassword = String(body.confirmPassword || "");
    const phone = String(body.phone || "").trim() || null;
    const requestedUserType = String(body.userType || "guest").trim().toLowerCase();
    const accessCode = String(body.accessCode || "");
    const validUserTypes = ["guest", "staff", "admin"];

    if (!validUserTypes.includes(requestedUserType)) {
        throw httpError("Select a valid user type.");
    }

    let role = "customer";

    if (requestedUserType === "staff" || requestedUserType === "admin") {
        const settingName = requestedUserType === "staff"
            ? "STAFF_SIGNUP_CODE"
            : "ADMIN_SIGNUP_CODE";
        const configuredCode = process.env[settingName];
        const isAdminSignup = requestedUserType === "admin";
        const shortStaffCodeAllowed = !isAdminSignup &&
            process.env.NODE_ENV !== "production" &&
            typeof configuredCode === "string" &&
            /^\d{6}$/.test(configuredCode);
        const codeIsConfigured = isAdminSignup
            ? typeof configuredCode === "string" && /^\d{6}$/.test(configuredCode)
            : shortStaffCodeAllowed || (typeof configuredCode === "string" && configuredCode.length >= 32);

        if (!codeIsConfigured) {
            throw httpError(
                `${requestedUserType === "staff" ? "Staff" : "Admin"} signup is invite-only. Ask an administrator to configure and provide an access code.`,
                403
            );
        }

        if (!matchesSignupCode(accessCode, configuredCode, isAdminSignup || shortStaffCodeAllowed ? 6 : 32)) {
            throw httpError("The staff/admin access code is invalid.", 403);
        }

        role = requestedUserType;
    }

    if (fullName.length < 2 || fullName.length > 150) {
        throw httpError("Enter your full name.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 254) {
        throw httpError("Enter a valid email address.");
    }

    if (password.length < 8 ||
        !/[A-Za-z]/.test(password) ||
        !/[0-9]/.test(password)) {
        throw httpError(
            "Password must have at least 8 characters, including letters and numbers."
        );
    }

    if (password !== confirmPassword) {
        throw httpError("Passwords do not match.");
    }

    if (phone && phone.length > 25) {
        throw httpError("Phone number is too long.");
    }

    if (body.termsAccepted !== true) {
        throw httpError("You must accept the Terms of Service and Privacy Policy.");
    }

    if (!process.env.JWT_SECRET ||
        process.env.JWT_SECRET.length < 32) {
        throw new Error("Set a strong JWT_SECRET in Backend/.env.");
    }

    if (process.env.NODE_ENV === "production" && !mailer) {
        throw new Error("Configure SMTP before enabling production registration.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const verificationCode = String(
        crypto.randomInt(100000, 1000000)
    );

    const codeHash = await bcrypt.hash(verificationCode, 10);

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [result] = await connection.execute(
            `INSERT INTO users
                (full_name, email, password_hash, phone_number, role,
                 email_verified, account_status, terms_accepted_at)
             VALUES (?, ?, ?, ?, ?, FALSE, 'pending', CURRENT_TIMESTAMP)`,
            [
                fullName,
                email,
                passwordHash,
                phone,
                role
            ]
        );

        const userId = result.insertId;

        await connection.execute(
            `INSERT INTO email_verification_codes
                (user_id, code_hash, attempts, expires_at)
             VALUES (?, ?, 0, ?)`,
            [userId, codeHash, expiresAt]
        );

        // Send the email before committing. A mail error rolls back
        // the new account, allowing the customer to retry registration.
        await sendVerificationEmail(email, fullName, verificationCode);

        await connection.commit();

        return {
            status: 201,
            data: {
                message:
                    "Account created. Enter the verification code to activate your account.",
                email,
                verificationRequired: true
            }
        };
    } catch (error) {
        await connection.rollback();

        if (error.code === "ER_DUP_ENTRY") {
            throw httpError("An account with this email already exists.", 409);
        }

        throw error;
    } finally {
        connection.release();
    }
}

async function resendVerification(body, clientAddress) {
    const email = normalizeEmail(body.email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        throw httpError("Enter a valid email address.");
    }

    const responseData = {
        message: "If this email belongs to an account awaiting verification, a new code was sent. Check your inbox and spam folder."
    };
    const cooldownKey = `${clientAddress || "local"}:${email}`;
    const now = Date.now();
    const lastRequest = verificationResendCooldowns.get(cooldownKey) || 0;

    if (now - lastRequest < VERIFICATION_RESEND_COOLDOWN_MS) {
        if (process.env.NODE_ENV !== "production") {
            responseData.message = "The API is connected. Wait 30 seconds before requesting another code.";
        }
        return { status: 200, data: responseData };
    }

    // Record the request even when no matching account exists, so this route
    // does not reveal which email addresses have accounts.
    verificationResendCooldowns.set(cooldownKey, now);

    for (const [key, timestamp] of verificationResendCooldowns) {
        if (now - timestamp >= VERIFICATION_RESEND_COOLDOWN_MS) {
            verificationResendCooldowns.delete(key);
        }
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [users] = await connection.execute(
            `SELECT user_id, full_name
             FROM users
             WHERE email = ? AND email_verified = FALSE AND account_status = 'pending'
             LIMIT 1
             FOR UPDATE`,
            [email]
        );

        if (users.length === 0) {
            await connection.commit();
            if (process.env.NODE_ENV !== "production") {
                responseData.message = "The API is connected, but this email has no pending unverified account. Check the email address or create the account first.";
            }
            return { status: 200, data: responseData };
        }

        const verificationCode = String(crypto.randomInt(100000, 1000000));
        const codeHash = await bcrypt.hash(verificationCode, 10);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        const user = users[0];

        await connection.execute(
            "DELETE FROM email_verification_codes WHERE user_id = ?",
            [user.user_id]
        );

        await connection.execute(
            `INSERT INTO email_verification_codes
                (user_id, code_hash, attempts, expires_at)
             VALUES (?, ?, 0, ?)`,
            [user.user_id, codeHash, expiresAt]
        );

        // If Gmail rejects the message, roll back the code replacement so the
        // previous code remains usable until it expires.
        await sendVerificationEmail(email, user.full_name, verificationCode);
        await connection.commit();

        if (process.env.NODE_ENV !== "production") {
            responseData.message = mailer
                ? "The API sent a new code. For local development, it is also printed in the Backend terminal."
                : "The API is connected. Gmail SMTP is not configured yet; the new code is in the Backend terminal.";
        }

        return { status: 200, data: responseData };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function verifyEmail(body) {
    const email = normalizeEmail(body.email);
    const code = String(body.code || "").trim();

    if (!/^\d{6}$/.test(code)) {
        throw httpError("Enter the 6-digit verification code.");
    }

    const [rows] = await db.execute(
        `SELECT u.user_id, v.code_hash, v.expires_at, v.attempts
         FROM users u
         INNER JOIN email_verification_codes v ON v.user_id = u.user_id
         WHERE u.email = ?
         LIMIT 1`,
        [email]
    );

    if (rows.length === 0) {
        throw httpError("Verification code is missing or expired.", 400);
    }

    const record = rows[0];

    if (record.attempts >= 5) {
        await db.execute(
            "DELETE FROM email_verification_codes WHERE user_id = ?",
            [record.user_id]
        );

        throw httpError(
            "Too many attempts. Register again or request a new code.",
            429
        );
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
        await db.execute(
            "DELETE FROM email_verification_codes WHERE user_id = ?",
            [record.user_id]
        );

        throw httpError("Verification code has expired.", 400);
    }

    const matches = await bcrypt.compare(code, record.code_hash);

    if (!matches) {
        await db.execute(
            `UPDATE email_verification_codes
             SET attempts = attempts + 1
             WHERE user_id = ?`,
            [record.user_id]
        );

        throw httpError("Incorrect verification code.", 400);
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE users
             SET email_verified = TRUE,
                 account_status = 'active',
                 verified_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [record.user_id]
        );

        await connection.execute(
            "DELETE FROM email_verification_codes WHERE user_id = ?",
            [record.user_id]
        );

        await connection.commit();

        return {
            status: 200,
            data: {
                message: "Email verified successfully. You can now log in."
            }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function loginCustomer(body) {
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");

    const [rows] = await db.execute(
        `SELECT user_id, full_name, email, password_hash,
                role, email_verified, account_status
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    if (rows.length === 0) {
        throw httpError("Invalid email or password.", 401);
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(
        password,
        user.password_hash
    );

    if (!passwordMatches) {
        throw httpError("Invalid email or password.", 401);
    }

    if (!user.email_verified) {
        throw httpError("Please verify your email before logging in.", 403);
    }

    if (user.account_status !== "active") {
        throw httpError("This account is not currently active.", 403);
    }

    if (!process.env.JWT_SECRET ||
        process.env.JWT_SECRET.length < 32) {
        throw new Error("Set a strong JWT_SECRET in Backend/.env.");
    }

    const token = jwt.sign(
        { role: user.role },
        process.env.JWT_SECRET,
        {
            subject: String(user.user_id),
            expiresIn: "2h",
            issuer: "wavefront-villacruz-api"
        }
    );

    return {
        status: 200,
        data: {
            message: "Login successful.",
            token,
            user: {
                userId: user.user_id,
                fullName: user.full_name,
                email: user.email,
                role: user.role
            }
        }
    };
}

function getAuthenticatedUser(req, allowedRoles = ["customer"]) {
    const authorization = String(req.headers.authorization || "");
    const match = authorization.match(/^Bearer\s+(.+)$/i);

    if (!match) {
        throw httpError("Please log in to continue.", 401);
    }

    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error("Set a strong JWT_SECRET in Backend/.env.");
    }

    let claims;
    try {
        claims = jwt.verify(match[1], process.env.JWT_SECRET, {
            issuer: "wavefront-villacruz-api"
        });
    } catch {
        throw httpError("Your session has expired. Please log in again.", 401);
    }

    const userId = Number(claims.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw httpError("Your session is invalid. Please log in again.", 401);
    }

    if (!allowedRoles.includes(claims.role)) {
        throw httpError("You do not have permission to do that.", 403);
    }

    return { userId, role: claims.role };
}

function validateStayDates(checkInValue, checkOutValue) {
    const checkIn = String(checkInValue || "");
    const checkOut = String(checkOutValue || "");
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(checkIn) || !datePattern.test(checkOut)) {
        throw httpError("Choose valid check-in and check-out dates.");
    }

    const start = new Date(`${checkIn}T00:00:00.000Z`);
    const end = new Date(`${checkOut}T00:00:00.000Z`);
    if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) ||
        start.toISOString().slice(0, 10) !== checkIn ||
        end.toISOString().slice(0, 10) !== checkOut) {
        throw httpError("Choose valid check-in and check-out dates.");
    }

    const today = new Date().toISOString().slice(0, 10);
    if (checkIn < today) {
        throw httpError("Check-in must be today or a future date.");
    }
    if (checkOut <= checkIn) {
        throw httpError("Check-out must be after check-in.");
    }

    const nights = Math.round((end - start) / 86_400_000);
    if (nights > 90) {
        throw httpError("A reservation cannot be longer than 90 nights.");
    }

    return { checkIn, checkOut, nights };
}

async function getRoomTypes(resortCode, url) {
    if (!["wavefront", "villa_cruz"].includes(resortCode)) {
        throw httpError("Resort not found.", 404);
    }
    if (resortCode === "villa_cruz") await ensureVillaCruzCatalog();
    await ensureRoomInventoryTable();

    const checkInParam = url.searchParams.get("checkIn");
    const checkOutParam = url.searchParams.get("checkOut");
    let stay = null;

    if (checkInParam || checkOutParam) {
        stay = validateStayDates(checkInParam, checkOutParam);
    }

    const adults = Math.max(1, Number.parseInt(url.searchParams.get("adults") || "1", 10));
    const children = Math.max(0, Number.parseInt(url.searchParams.get("children") || "0", 10));
    if (!Number.isSafeInteger(adults) || !Number.isSafeInteger(children) || adults + children > 20) {
        throw httpError("Enter a valid guest count.");
    }

    const availabilityClause = stay
        ? `AND NOT EXISTS (
                SELECT 1
                FROM reservations booked
                WHERE booked.room_id = room.room_id
                  AND booked.check_in < ?
                  AND booked.check_out > ?
                  AND (
                    booked.status IN ('pending_verification', 'confirmed', 'checked_in')
                    OR booked.status = 'pending_payment'
                  )
            )`
        : "";
    const params = stay
        ? [stay.checkOut, stay.checkIn, resortCode, adults + children]
        : [resortCode, adults + children];
    const nonPoolRoomFilter = resortCode === "wavefront"
        ? "AND LOWER(room_type.room_name) NOT LIKE '%pool%'"
        : "";

    const [rows] = await db.execute(
        `SELECT room_type.room_type_id, room_type.room_name, room_type.description,
                room_type.bed_info, room_type.max_guests, room_type.area_sqm,
                room_type.view_label, room_type.amenities, room_type.image_path,
                room_type.price_per_night, room_type.rate_unit,
                resort.entrance_fee_per_guest,
                resort.entrance_fee_child,
                COUNT(room.room_id) AS available_units,
                (SELECT COUNT(*)
                   FROM rooms unit_inventory
                  WHERE unit_inventory.room_type_id = room_type.room_type_id
                    AND unit_inventory.is_active = TRUE) AS total_units
         FROM resorts resort
         INNER JOIN room_types room_type ON room_type.resort_id = resort.resort_id
         LEFT JOIN rooms room
           ON room.room_type_id = room_type.room_type_id
          AND room.is_active = TRUE
         LEFT JOIN staff_room_inventory unit_state ON unit_state.room_id = room.room_id
          AND unit_state.status <> 'available'
          ${availabilityClause}
         WHERE resort.resort_code = ?
           AND resort.is_active = TRUE
           AND room_type.is_active = TRUE
           AND unit_state.room_id IS NULL
           ${nonPoolRoomFilter}
           AND (room_type.max_guests IS NULL OR room_type.max_guests >= ?)
         GROUP BY room_type.room_type_id, resort.entrance_fee_per_guest, resort.entrance_fee_child
         ORDER BY room_type.price_per_night, room_type.room_name`,
        params
    );

    return {
        status: 200,
        data: {
            resort: resortCode,
            checkIn: stay?.checkIn || null,
            checkOut: stay?.checkOut || null,
            roomTypes: rows.map(row => ({
                ...row,
                room_type_id: Number(row.room_type_id),
                max_guests: row.max_guests === null ? null : Number(row.max_guests),
                area_sqm: row.area_sqm === null ? null : Number(row.area_sqm),
                price_per_night: row.price_per_night === null ? null : Number(row.price_per_night),
                entrance_fee_per_guest: Number(row.entrance_fee_per_guest || 0),
                entrance_fee_adult: Number(row.entrance_fee_per_guest || 0),
                entrance_fee_child: Number(row.entrance_fee_child ?? row.entrance_fee_per_guest ?? 0),
                available_units: Number(row.available_units),
                total_units: Number(row.total_units),
                amenities: typeof row.amenities === "string"
                    ? JSON.parse(row.amenities)
                    : row.amenities
            }))
        }
    };
}

async function getWavefrontInformation(section) {
    const allowedSections = ["overview", "amenities", "events", "rooms", "function-hall", "activities", "location"];
    if (!allowedSections.includes(section)) {
        throw httpError("Resort information section not found.", 404);
    }
    if (section === "amenities" || section === "events") {
        return await getPublicResortContent("wavefront", section === "events" ? "event" : "amenity");
    }

    const [resortRows] = await db.execute(
        `SELECT resort_id, resort_code, resort_name
         FROM resorts
         WHERE resort_code = 'wavefront' AND is_active = TRUE
         LIMIT 1`
    );

    const resortRow = resortRows[0];
    if (!resortRow) throw httpError("Wavefront Beach Resort was not found.", 404);

    let roomTypes = [];
    if (section === "rooms" || section === "function-hall") {
        const [rows] = await db.execute(
            `SELECT room_type.room_type_id, room_type.room_name, room_type.description,
                    room_type.bed_info, room_type.max_guests, room_type.area_sqm,
                    room_type.view_label, room_type.amenities, room_type.image_path,
                    room_type.price_per_night, room_type.rate_unit,
                    COUNT(room.room_id) AS total_units
             FROM room_types room_type
             INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
             LEFT JOIN rooms room
               ON room.room_type_id = room_type.room_type_id
              AND room.is_active = TRUE
             WHERE resort.resort_code = 'wavefront'
               AND resort.is_active = TRUE
               AND room_type.is_active = TRUE
               AND LOWER(room_type.room_name) NOT LIKE '%pool%'
             GROUP BY room_type.room_type_id
             ORDER BY room_type.price_per_night, room_type.room_name`
        );

        roomTypes = rows.map(row => ({
            room_type_id: Number(row.room_type_id),
            room_name: row.room_name,
            description: row.description,
            bed_info: row.bed_info,
            max_guests: row.max_guests === null ? null : Number(row.max_guests),
            area_sqm: row.area_sqm === null ? null : Number(row.area_sqm),
            view_label: row.view_label,
            amenities: typeof row.amenities === "string" ? JSON.parse(row.amenities) : row.amenities,
            image_path: row.image_path,
            price_per_night: row.price_per_night === null ? null : Number(row.price_per_night),
            rate_unit: row.rate_unit,
            total_units: Number(row.total_units)
        }));
    }

    return createInformationResponse({
        id: Number(resortRow.resort_id),
        code: resortRow.resort_code,
        name: resortRow.resort_name
    }, roomTypes, section);
}

async function createReservation(req, user, body, resortCode) {
    if (resortCode === "villa_cruz") await ensureVillaCruzCatalog();
    await ensureRoomInventoryTable();
    const roomTypeId = Number(body.roomTypeId);
    const adults = Number(body.adults);
    const children = Number(body.children || 0);
    const paymentOption = String(body.paymentOption || "");
    const paymentMethod = String(body.paymentMethod || "");
    const referenceNumber = String(body.referenceNumber || "").trim();
    const specialRequests = String(body.specialRequests || "").trim() || null;
    const stay = validateStayDates(body.checkIn, body.checkOut);
    if (!Number.isSafeInteger(roomTypeId) || roomTypeId <= 0) throw httpError("Choose a valid room or cottage.");
    if (!Number.isInteger(adults) || adults < 1 || adults > 20 || !Number.isInteger(children) || children < 0 || children > 20 || adults + children > 20) {
        throw httpError("Enter a valid number of guests.");
    }
    if (!["deposit", "full"].includes(paymentOption)) throw httpError("Choose a deposit or full payment.");
    if (!["gcash", "bank_transfer", "cash"].includes(paymentMethod)) throw httpError("Choose GCash, bank transfer, or cash at the resort.");
    if (paymentMethod === "bank_transfer" && (referenceNumber.length < 4 || referenceNumber.length > 100)) {
        throw httpError("Enter your bank transfer or Maya reference number.");
    }
    if (specialRequests && specialRequests.length > 2000) throw httpError("Special requests must be 2,000 characters or less.");
    if (paymentMethod === "gcash") {
        getPayMongoSecretKey();
        getFrontendBaseUrl(req);
    }

    const connection = await db.getConnection();
    let reservation;
    let roomName;
    let reservationId;
    try {
        await connection.beginTransaction();
        const [typeRows] = await connection.execute(
            `SELECT room_type.room_type_id, room_type.room_name, room_type.max_guests,
                    room_type.price_per_night, room_type.rate_unit,
                    resort.resort_id, resort.entrance_fee_per_guest,
                    resort.entrance_fee_child
             FROM room_types room_type
             INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
             WHERE room_type.room_type_id = ? AND resort.resort_code = ?
               AND room_type.is_active = TRUE AND resort.is_active = TRUE
               AND (? = 'villa_cruz' OR LOWER(room_type.room_name) NOT LIKE '%pool%')
             FOR UPDATE`,
            [roomTypeId, resortCode, resortCode]
        );
        if (!typeRows.length) throw httpError("That room or cottage is not available.", 404);
        const roomType = typeRows[0];
        roomName = roomType.room_name;
        if (roomType.price_per_night === null) throw httpError("The resort has not set a rate for this room yet.", 409);
        if (roomType.max_guests !== null && adults + children > Number(roomType.max_guests)) {
            throw httpError(`This room allows up to ${roomType.max_guests} guests.`);
        }
        const [roomRows] = await connection.execute(
            `SELECT room_id FROM rooms
             WHERE room_type_id = ? AND is_active = TRUE
               AND NOT EXISTS (SELECT 1 FROM staff_room_inventory inventory WHERE inventory.room_id = rooms.room_id AND inventory.status <> 'available')
             ORDER BY room_id FOR UPDATE`,
            [roomTypeId]
        );
        let availableRoomId = null;
        for (const room of roomRows) {
            const [conflicts] = await connection.execute(
                `SELECT reservation_id FROM reservations
                 WHERE room_id = ? AND check_in < ? AND check_out > ?
                   AND status IN ('pending_payment', 'pending_verification', 'confirmed', 'checked_in')
                 LIMIT 1`,
                [room.room_id, stay.checkOut, stay.checkIn]
            );
            if (!conflicts.length) { availableRoomId = room.room_id; break; }
        }
        if (!availableRoomId) throw httpError("No room of this type is available for those dates.", 409);

        const nightlyRate = Number(roomType.price_per_night);
        const rateUnit = roomType.rate_unit === "day" ? "day" : "night";
        const adultEntranceFee = Number(roomType.entrance_fee_per_guest || 0);
        const childEntranceFee = Number(roomType.entrance_fee_child ?? roomType.entrance_fee_per_guest ?? 0);
        const entranceFeeAmount = Math.round((adultEntranceFee * adults + childEntranceFee * children) * 100) / 100;
        const totalAmount = Math.round((nightlyRate * stay.nights + entranceFeeAmount) * 100) / 100;
        const amountDue = paymentOption === "full" ? totalAmount : Math.ceil(totalAmount * 0.3);
        const balanceDue = Math.max(0, Math.round((totalAmount - amountDue) * 100) / 100);
        const reservationCode = `${resortCode === "wavefront" ? "WF" : "VC"}-RES-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const initialStatus = paymentMethod === "gcash" ? "pending_payment" : "pending_verification";
        const [reservationResult] = await connection.execute(
            `INSERT INTO reservations
                (reservation_code, user_id, room_id, check_in, check_out, adults, children,
                 nights, nightly_rate, rate_unit, entrance_fee_amount, total_amount, payment_option, amount_due_at_booking,
                 amount_paid, balance_due, status, hold_expires_at, special_requests)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?,
                     CASE WHEN ? = 'gcash' THEN DATE_ADD(NOW(), INTERVAL 30 MINUTE) ELSE NULL END, ?)`,
            [reservationCode, user.userId, availableRoomId, stay.checkIn, stay.checkOut,
                adults, children, stay.nights, nightlyRate, rateUnit, entranceFeeAmount, totalAmount, paymentOption,
                amountDue, balanceDue, initialStatus, paymentMethod, specialRequests]
        );
        reservationId = Number(reservationResult.insertId);
        await connection.execute(
            `INSERT INTO payments
                (reservation_id, payment_method, payment_type, reference_number, amount, status)
             VALUES (?, ?, ?, ?, ?, 'pending')`,
            [reservationId, paymentMethod, paymentOption, paymentMethod === "bank_transfer" ? referenceNumber : null, amountDue]
        );
        await connection.commit();
        reservation = {
            reservationId, reservationCode, roomName, checkIn: stay.checkIn, checkOut: stay.checkOut,
            nights: stay.nights, rateUnit, entranceFeeAmount, adults, children, nightlyRate, totalAmount, amountDue, balanceDue,
            paymentOption, paymentMethod, status: initialStatus
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    if (paymentMethod === "bank_transfer") {
        return {
            status: 201,
            data: {
                message: "Reservation submitted. Your bank transfer reference is waiting for resort verification.",
                reservation
            }
        };
    }
    if (paymentMethod === "cash") {
        return {
            status: 201,
            data: {
                message: "Cash reservation submitted. Pay the selected amount at the resort front desk; staff will verify it before confirming your reservation.",
                reservation
            }
        };
    }
    let checkout;
    try {
        checkout = await createPayMongoCheckout(req, reservation, roomName, user.userId, resortCode);
        const [updated] = await db.execute(
            `UPDATE payments SET reference_number = ?
             WHERE reservation_id = ? AND payment_method = 'gcash'
               AND status = 'pending' AND reference_number IS NULL`,
            [checkout.id, reservationId]
        );
        if (!updated.affectedRows) throw new Error("The checkout session could not be linked to the reservation.");
    } catch (error) {
        if (checkout?.id) {
            try { await expireCheckoutSession(checkout.id); } catch { /* checkout URL was never returned */ }
        }
        await db.execute(
            `UPDATE reservations SET status = 'cancelled', hold_expires_at = NULL
             WHERE reservation_id = ? AND status = 'pending_payment'`,
            [reservationId]
        );
        await db.execute(
            `UPDATE payments SET status = 'rejected'
             WHERE reservation_id = ? AND payment_method = 'gcash' AND status = 'pending'`,
            [reservationId]
        );
        throw error;
    }
    return {
        status: 201,
        data: {
            message: "Reservation created. Complete the GCash payment to secure your stay.",
            checkoutUrl: checkout.url,
            reservation
        }
    };
}
async function getMyReservations(user) {
    const [rows] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code,
                reservation.check_in, reservation.check_out, reservation.adults,
                reservation.children, reservation.nights, reservation.nightly_rate,
                reservation.rate_unit, reservation.entrance_fee_amount,
                reservation.total_amount, reservation.payment_option,
                reservation.amount_due_at_booking, reservation.amount_paid,
                reservation.balance_due, reservation.status, reservation.created_at,
                room_type.room_name, room_type.bed_info, room_type.image_path,
                resort.resort_code, resort.resort_name,
                payment.payment_method, payment.payment_type,
                CASE WHEN LEFT(payment.reference_number, 3) = 'cs_' THEN NULL ELSE payment.reference_number END AS reference_number,
                payment.status AS payment_status
         FROM reservations reservation
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         LEFT JOIN payments payment ON payment.payment_id = (
             SELECT latest.payment_id FROM payments latest
             WHERE latest.reservation_id = reservation.reservation_id
             ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
         )
         WHERE reservation.user_id = ?
         ORDER BY reservation.created_at DESC`,
        [user.userId]
    );

    return {
        status: 200,
        data: {
            reservations: rows.map(row => ({
                ...row,
                reservation_id: Number(row.reservation_id),
                adults: Number(row.adults),
                children: Number(row.children),
                nights: Number(row.nights),
                nightly_rate: Number(row.nightly_rate),
                entrance_fee_amount: Number(row.entrance_fee_amount),
                total_amount: Number(row.total_amount),
                amount_due_at_booking: Number(row.amount_due_at_booking),
                amount_paid: Number(row.amount_paid),
                balance_due: Number(row.balance_due)
            }))
        }
    };
}

async function getPendingPaymentReservations() {
    const [rows] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code,
                reservation.check_in, reservation.check_out, reservation.nights,
                reservation.rate_unit, reservation.entrance_fee_amount,
                reservation.total_amount, reservation.amount_due_at_booking,
                reservation.balance_due, reservation.payment_option,
                reservation.status AS reservation_status,
                room_type.room_name, resort.resort_name, resort.resort_code,
                customer.user_id, customer.full_name, customer.email,
                payment.payment_method, payment.payment_type,
                payment.reference_number, payment.amount, payment.submitted_at
         FROM reservations reservation
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         INNER JOIN payments payment ON payment.payment_id = (
             SELECT latest.payment_id FROM payments latest
             WHERE latest.reservation_id = reservation.reservation_id
             ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
         )
         WHERE reservation.status = 'pending_verification'
           AND payment.status = 'pending'
         ORDER BY payment.submitted_at ASC`
    );

    return {
        status: 200,
        data: {
            reservations: rows.map(row => ({
                ...row,
                reservation_id: Number(row.reservation_id),
                nights: Number(row.nights),
                entrance_fee_amount: Number(row.entrance_fee_amount),
                total_amount: Number(row.total_amount),
                amount_due_at_booking: Number(row.amount_due_at_booking),
                balance_due: Number(row.balance_due),
                amount: Number(row.amount)
            }))
        }
    };
}

async function ensureWalkinTable() {
    if (!staffTablesReady) {
        staffTablesReady = (async () => {
            await db.execute(
                `CREATE TABLE IF NOT EXISTS staff_walkin_guests (
                    walkin_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    guest_name VARCHAR(150) NOT NULL,
                    phone VARCHAR(25) NOT NULL,
                    email VARCHAR(254) NULL,
                    resort_code VARCHAR(30) NOT NULL,
                    room_name VARCHAR(120) NOT NULL,
                    room_type_id BIGINT UNSIGNED NULL,
                    room_id BIGINT UNSIGNED NULL,
                    check_in DATE NOT NULL,
                    check_out DATE NOT NULL,
                    adults TINYINT UNSIGNED NOT NULL DEFAULT 1,
                    children TINYINT UNSIGNED NOT NULL DEFAULT 0,
                    amount DECIMAL(10,2) NOT NULL DEFAULT 0,
                    payment_method VARCHAR(30) NOT NULL,
                    status ENUM('checked_in','pending_payment','pending','checked_out') NOT NULL DEFAULT 'checked_in',
                    created_by BIGINT UNSIGNED NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (walkin_id),
                    CONSTRAINT fk_staff_walkin_creator FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL
                ) ENGINE=InnoDB`
            );

            const [columns] = await db.execute(
                `SELECT COLUMN_NAME FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'staff_walkin_guests'`
            );
            const columnNames = new Set(columns.map(column => column.COLUMN_NAME));
            if (!columnNames.has("room_type_id")) {
                await db.execute("ALTER TABLE staff_walkin_guests ADD COLUMN room_type_id BIGINT UNSIGNED NULL");
            }
            if (!columnNames.has("room_id")) {
                await db.execute("ALTER TABLE staff_walkin_guests ADD COLUMN room_id BIGINT UNSIGNED NULL");
            }

            await db.execute(
                `CREATE TABLE IF NOT EXISTS staff_walkin_payments (
                    walkin_payment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    walkin_id BIGINT UNSIGNED NOT NULL,
                    payment_reference VARCHAR(80) NOT NULL,
                    amount DECIMAL(10,2) NOT NULL,
                    payment_method VARCHAR(30) NOT NULL,
                    reference_number VARCHAR(100) NULL,
                    status ENUM('verified','pending','rejected','refunded') NOT NULL DEFAULT 'verified',
                    created_by BIGINT UNSIGNED NULL,
                    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    verified_at TIMESTAMP NULL,
                    PRIMARY KEY (walkin_payment_id),
                    UNIQUE KEY uq_staff_walkin_payment_reference (payment_reference),
                    KEY idx_staff_walkin_payment_guest (walkin_id)
                ) ENGINE=InnoDB`
            );
        })().catch(error => {
            staffTablesReady = null;
            throw error;
        });
    }
    await staffTablesReady;
}

async function ensureRoomInventoryTable() {
    if (!roomInventoryReady) {
        roomInventoryReady = db.execute(
            `CREATE TABLE IF NOT EXISTS staff_room_inventory (
                room_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
                status ENUM('available','maintenance','unavailable') NOT NULL DEFAULT 'available',
                note VARCHAR(500) NULL,
                updated_by BIGINT UNSIGNED NULL,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                KEY idx_staff_room_inventory_status (status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
        ).catch(error => { roomInventoryReady = null; throw error; });
    }
    await roomInventoryReady;
}

async function ensurePublicContentTable() {
    if (!publicContentReady) {
        publicContentReady = (async () => {
            await db.execute(
                `CREATE TABLE IF NOT EXISTS resort_public_content (
                    content_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    resort_id INT UNSIGNED NOT NULL,
                    content_type ENUM('amenity','event') NOT NULL,
                    name VARCHAR(180) NOT NULL,
                    category VARCHAR(80) NOT NULL DEFAULT '',
                    description TEXT NULL,
                    image_path VARCHAR(500) NULL,
                    status VARCHAR(30) NOT NULL DEFAULT 'available',
                    public_visible BOOLEAN NOT NULL DEFAULT TRUE,
                    fee DECIMAL(10,2) NOT NULL DEFAULT 0,
                    fee_unit VARCHAR(40) NOT NULL DEFAULT 'Complimentary',
                    start_date DATE NULL,
                    end_date DATE NULL,
                    start_time TIME NULL,
                    end_time TIME NULL,
                    recurrence VARCHAR(30) NOT NULL DEFAULT 'One-time',
                    min_guests INT UNSIGNED NULL,
                    max_guests INT UNSIGNED NULL,
                    details JSON NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (content_id),
                    UNIQUE KEY uq_resort_public_content (resort_id, content_type, name),
                    KEY idx_resort_public_content_type (resort_id, content_type, public_visible),
                    CONSTRAINT fk_resort_public_content_resort FOREIGN KEY (resort_id) REFERENCES resorts(resort_id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
            );
            const [resorts] = await db.execute("SELECT resort_id, resort_code FROM resorts WHERE resort_code IN ('wavefront','villa_cruz')");
            const ids = new Map(resorts.map(row => [row.resort_code, Number(row.resort_id)]));
            for (const item of publicContentCatalog) {
                const resortId = ids.get(item.resort);
                if (!resortId) continue;
                const hasGalleryImages = Array.isArray(item.details?.galleryImages);
                const duplicateUpdate = hasGalleryImages
                    ? "details = JSON_SET(COALESCE(details, JSON_OBJECT()), '$.galleryImages', JSON_EXTRACT(?, '$'))"
                    : "image_path = COALESCE(NULLIF(image_path, ''), VALUES(image_path))";
                const values = [resortId, item.type, item.name, item.category || "", item.description || "", item.image || null,
                    item.status || "available", item.fee || 0, item.feeUnit || "Complimentary", item.startDate || null,
                    item.endDate || item.startDate || null, item.startTime || null, item.endTime || null,
                    item.recurrence || item.details?.recurrence || "One-time", item.minGuests || null,
                    item.maxGuests || null, JSON.stringify(item.details || {})];
                if (hasGalleryImages) values.push(JSON.stringify(item.details.galleryImages));
                await db.execute(
                    `INSERT INTO resort_public_content
                        (resort_id, content_type, name, category, description, image_path, status,
                         fee, fee_unit, start_date, end_date, start_time, end_time, recurrence,
                         min_guests, max_guests, details)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE ${duplicateUpdate}`,
                    values
                );
            }
        })().catch(error => { publicContentReady = null; throw error; });
    }
    await publicContentReady;
}

const resortIndex = code => code === "wavefront" ? 0 : code === "villa_cruz" ? 1 : -1;
const normalizeContentRow = row => ({
    id: Number(row.content_id), resortId: Number(row.resort_id), resortCode: row.resort_code,
    name: row.name, category: row.category || "", description: row.description || "", image: row.image_path || "",
    status: row.status, publicVisible: Boolean(row.public_visible), fee: Number(row.fee || 0), feeUnit: row.fee_unit,
    startDate: row.start_date ? String(row.start_date).slice(0, 10) : "", endDate: row.end_date ? String(row.end_date).slice(0, 10) : "",
    startTime: row.start_time ? String(row.start_time).slice(0, 5) : "", endTime: row.end_time ? String(row.end_time).slice(0, 5) : "",
    recurrence: row.recurrence || "One-time", minGuests: row.min_guests === null ? "" : Number(row.min_guests),
    maxGuests: row.max_guests === null ? "" : Number(row.max_guests), details: parseJsonColumn(row.details, {})
});

async function getPublicResortContent(resortCode, type) {
    await ensurePublicContentTable();
    const [rows] = await db.execute(
        `SELECT content.*, resort.resort_code FROM resort_public_content content
         INNER JOIN resorts resort ON resort.resort_id = content.resort_id
         WHERE resort.resort_code = ? AND content.content_type = ? AND content.public_visible = TRUE
           AND (content.content_type <> 'event' OR (content.status <> 'completed' AND (content.end_date IS NULL OR content.end_date >= CURDATE())))
         ORDER BY content.start_date IS NULL, content.start_date, content.name`, [resortCode, type]
    );
    const items = rows.map(row => {
        const item = normalizeContentRow(row);
        if (type === "event") return {
            id: item.id, title: item.name, name: item.name, category: item.category,
            description: item.description, image: item.image, startDate: item.startDate,
            endDate: item.endDate || item.startDate, status: item.status, startTime: item.startTime,
            endTime: item.endTime, recurrence: item.recurrence, minGuests: item.minGuests,
            maxGuests: item.maxGuests, ...item.details
        };
        return { id: item.id, name: item.name, description: item.description, image: item.image, status: item.status, category: item.category, fee: item.fee, feeUnit: item.feeUnit, ...item.details };
    });
    return { section: type === "event" ? "events" : "amenities", title: type === "event" ? "Resort Events" : "Amenities", items };
}

async function getStaffRooms() {
    await ensureRoomInventoryTable();
    await ensureWalkinTable();
    const [rows] = await db.execute(
        `SELECT room.room_id, room.is_active, type.room_type_id, type.room_name, type.description, type.image_path,
                type.max_guests, type.price_per_night, type.rate_unit,
                resort.resort_code, resort.resort_name, resort.entrance_fee_per_guest,
                resort.entrance_fee_child, inventory.status AS inventory_status,
                CASE
                  WHEN room.is_active = FALSE THEN 'Unavailable'
                  WHEN EXISTS (SELECT 1 FROM reservations r WHERE r.room_id = room.room_id AND r.check_in <= CURDATE() AND r.check_out > CURDATE() AND r.status IN ('confirmed','checked_in')) THEN 'Occupied'
                  WHEN EXISTS (SELECT 1 FROM staff_walkin_guests w WHERE w.room_id = room.room_id AND w.check_in <= CURDATE() AND w.check_out > CURDATE() AND w.status = 'checked_in') THEN 'Occupied'
                  WHEN EXISTS (SELECT 1 FROM reservations r WHERE r.room_id = room.room_id AND r.check_in >= CURDATE() AND r.status IN ('pending_payment','pending_verification','confirmed')) THEN 'Reserved'
                  WHEN EXISTS (SELECT 1 FROM staff_walkin_guests w WHERE w.room_id = room.room_id AND w.check_out > CURDATE() AND w.status IN ('pending_payment','pending','checked_in')) THEN 'Reserved'
                  WHEN inventory.status = 'maintenance' THEN 'Maintenance'
                  WHEN inventory.status = 'unavailable' THEN 'Unavailable'
                  ELSE 'Available'
                END AS effective_status
         FROM rooms room
         INNER JOIN room_types type ON type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = type.resort_id
         LEFT JOIN staff_room_inventory inventory ON inventory.room_id = room.room_id
         WHERE resort.resort_code IN ('wavefront','villa_cruz')
         ORDER BY resort.resort_code, type.room_name, room.room_id`
    );
    return { units: rows.map(row => ({
        id: Number(row.room_id), roomTypeId: Number(row.room_type_id), code: `${row.resort_code === "wavefront" ? "WBR" : "VCR"}-${/cottage|villa|house|nipa|hut/i.test(row.room_name) || row.rate_unit === "day" ? "C" : "R"}${String(row.room_id).padStart(2, "0")}`,
        name: row.room_name, category: row.room_name, image: row.image_path || "", type: /cottage|villa|house|nipa|hut/i.test(row.room_name) || row.rate_unit === "day" ? "Cottage" : "Room",
        resortCode: row.resort_code, resort: row.resort_name, min: 1, max: row.max_guests === null ? 20 : Number(row.max_guests),
        rate: row.price_per_night === null ? 0 : Number(row.price_per_night), rateUnit: row.rate_unit || "night",
        entranceFeeAdult: Number(row.entrance_fee_per_guest || 0),
        entranceFeeChild: Number(row.entrance_fee_child ?? row.entrance_fee_per_guest ?? 0),
        status: row.effective_status, editable: Boolean(row.is_active) && row.effective_status !== "Occupied" && row.effective_status !== "Reserved", isActive: Boolean(row.is_active)
    })) };
}

async function getStaffRoomTypes() {
    await ensureRoomInventoryTable();
    if (typeof ensureVillaCruzCatalog === "function") await ensureVillaCruzCatalog();
    const [rows] = await db.execute(
        `SELECT type.room_type_id, type.room_name, type.max_guests, type.price_per_night, type.rate_unit,
                resort.resort_code, resort.resort_name, COUNT(room.room_id) AS unit_count
         FROM room_types type INNER JOIN resorts resort ON resort.resort_id = type.resort_id
         LEFT JOIN rooms room ON room.room_type_id = type.room_type_id AND room.is_active = TRUE
         WHERE type.is_active = TRUE AND resort.is_active = TRUE AND resort.resort_code IN ('wavefront','villa_cruz')
           AND (resort.resort_code = 'villa_cruz' OR LOWER(type.room_name) NOT LIKE '%pool%')
         GROUP BY type.room_type_id, resort.resort_code, resort.resort_name
         ORDER BY resort.resort_code, type.room_name`
    );
    return { roomTypes: rows.map(row => ({ roomTypeId: Number(row.room_type_id), name: row.room_name, resortCode: row.resort_code, resort: row.resort_name, maxGuests: row.max_guests === null ? null : Number(row.max_guests), rate: row.price_per_night === null ? null : Number(row.price_per_night), rateUnit: row.rate_unit || "night", unitCount: Number(row.unit_count) })) };
}

async function getAdminRoomTypes() {
    await ensureRoomInventoryTable();
    await ensureVillaCruzCatalog();
    const [rows] = await db.execute(
        `SELECT type.room_type_id, type.room_name, type.description, type.max_guests, type.price_per_night,
                type.rate_unit, type.image_path, type.is_active, resort.resort_code, resort.resort_name,
                COUNT(CASE WHEN room.is_active = TRUE THEN room.room_id END) AS unit_count
         FROM room_types type JOIN resorts resort ON resort.resort_id = type.resort_id
         LEFT JOIN rooms room ON room.room_type_id = type.room_type_id
         WHERE resort.resort_code IN ('wavefront','villa_cruz')
           AND (resort.resort_code = 'villa_cruz' OR LOWER(type.room_name) NOT LIKE '%pool%')
         GROUP BY type.room_type_id, resort.resort_code, resort.resort_name
         ORDER BY resort.resort_code, type.room_name`
    );
    return rows.map(row => ({ roomTypeId: Number(row.room_type_id), name: row.room_name,
        description: row.description || '', maxGuests: row.max_guests === null ? null : Number(row.max_guests),
        rate: Number(row.price_per_night || 0), rateUnit: row.rate_unit || 'night', image: row.image_path || '',
        active: Boolean(row.is_active), resortCode: row.resort_code, resort: row.resort_name, unitCount: Number(row.unit_count) }));
}

async function saveAdminRoomType(body, id = null) {
    await ensureRoomInventoryTable();
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const resortCode = String(body.resortCode || '').trim().toLowerCase();
    const maxGuests = body.maxGuests === '' || body.maxGuests == null ? null : Number(body.maxGuests);
    const rate = Number(body.rate);
    const rateUnit = String(body.rateUnit || 'night').toLowerCase();
    if (name.length < 2 || name.length > 120 || description.length > 2000 ||
        !['wavefront','villa_cruz'].includes(resortCode) ||
        (maxGuests !== null && (!Number.isInteger(maxGuests) || maxGuests < 1 || maxGuests > 100)) ||
        !Number.isFinite(rate) || rate <= 0 || !['night','day'].includes(rateUnit)) {
        throw httpError('Enter a valid resort, room or cottage name, capacity, rate, and rate unit.');
    }
    const [resorts] = await db.execute('SELECT resort_id FROM resorts WHERE resort_code = ? AND is_active = TRUE LIMIT 1', [resortCode]);
    if (!resorts.length) throw httpError('The selected resort is not active.', 404);
    const [duplicates] = await db.execute(
        `SELECT room_type_id FROM room_types WHERE resort_id = ? AND LOWER(room_name) = LOWER(?)
         AND (? IS NULL OR room_type_id <> ?) LIMIT 1`, [Number(resorts[0].resort_id), name, id === null ? null : Number(id), id === null ? 0 : Number(id)]
    );
    if (duplicates.length) throw httpError('That resort already has a room or cottage with this name.', 409);
    const values = [Number(resorts[0].resort_id), name, description, maxGuests, String(body.image || '').trim() || null, rate, rateUnit];
    if (id) {
        const [existing] = await db.execute('SELECT room_type_id FROM room_types WHERE room_type_id = ? AND resort_id = ? LIMIT 1', [Number(id), values[0]]);
        if (!existing.length) throw httpError('Room or cottage type not found for that resort.', 404);
        const [result] = await db.execute(
            `UPDATE room_types SET room_name = ?, description = ?, max_guests = ?, image_path = ?, price_per_night = ?, rate_unit = ?, is_active = ?
             WHERE room_type_id = ? AND resort_id = ?`,
            [name, description, maxGuests, values[4], rate, rateUnit, body.active === false ? 0 : 1, Number(id), values[0]]
        );
        return { status: 200, data: { message: 'Room or cottage type updated.', roomTypeId: Number(id) } };
    }
    const quantity = Number(body.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw httpError('Choose a quantity from 1 to 100.');
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [created] = await connection.execute(
            `INSERT INTO room_types (resort_id, room_name, description, bed_info, max_guests, area_sqm, view_label,
                                     amenities, image_path, price_per_night, rate_unit, is_active)
             VALUES (?, ?, ?, '', ?, NULL, '', ?, ?, ?, ?, TRUE)`,
            [values[0], name, description, maxGuests, JSON.stringify(Array.isArray(body.amenities) ? body.amenities : []), values[4], rate, rateUnit]
        );
        const roomTypeId = Number(created.insertId);
        for (let i = 0; i < quantity; i++) await connection.execute('INSERT INTO rooms (room_type_id, is_active) VALUES (?, TRUE)', [roomTypeId]);
        await connection.commit();
        return { status: 201, data: { message: `Room or cottage type created with ${quantity} physical unit${quantity === 1 ? '' : 's'}.`, roomTypeId, quantity } };
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
}

async function createStaffRoomUnits(user, body) {
    await ensureRoomInventoryTable();
    const roomTypeId = Number(body.roomTypeId);
    const quantity = Number(body.quantity || 1);
    if (!Number.isSafeInteger(roomTypeId) || roomTypeId <= 0 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) {
        throw httpError("Choose a room type and enter a quantity from 1 to 100.");
    }
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [types] = await connection.execute(
            `SELECT type.room_type_id, type.room_name, resort.resort_code
             FROM room_types type INNER JOIN resorts resort ON resort.resort_id = type.resort_id
             WHERE type.room_type_id = ? AND type.is_active = TRUE AND resort.is_active = TRUE
             LIMIT 1 FOR UPDATE`, [roomTypeId]
        );
        if (!types.length) throw httpError("That room or cottage type is not active.", 404);
        if (types[0].resort_code === "wavefront" && /pool/i.test(types[0].room_name)) throw httpError("Pool inventory is not a room or cottage unit.", 400);
        const created = [];
        for (let index = 0; index < quantity; index++) {
            const [result] = await connection.execute("INSERT INTO rooms (room_type_id, is_active) VALUES (?, TRUE)", [roomTypeId]);
            created.push(Number(result.insertId));
        }
        await connection.commit();
        return { status: 201, data: { message: `${quantity} physical unit${quantity === 1 ? "" : "s"} added.`, roomTypeId, roomName: types[0].room_name, roomIds: created } };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
}

async function updateStaffRoomStatus(roomId, body, user) {
    await ensureRoomInventoryTable();
    await ensureWalkinTable();
    const status = String(body.status || "").toLowerCase();
    if (!["available", "maintenance", "unavailable"].includes(status)) throw httpError("Choose Available, Maintenance, or Unavailable.");
    const [rooms] = await db.execute("SELECT room_id, is_active FROM rooms WHERE room_id = ? LIMIT 1", [roomId]);
    if (!rooms.length) throw httpError("Room or cottage not found.", 404);
    if (!rooms[0].is_active) throw httpError("This inactive unit cannot be changed from the staff screen.", 409);
    const [currentBookings] = await db.execute(
        `SELECT reservation_id FROM reservations
         WHERE room_id = ? AND check_in <= CURDATE() AND check_out > CURDATE()
           AND status IN ('confirmed','checked_in') LIMIT 1`, [roomId]
    );
    const [currentWalkins] = await db.execute(
        `SELECT walkin_id FROM staff_walkin_guests
         WHERE room_id = ? AND check_in <= CURDATE() AND check_out > CURDATE()
           AND status = 'checked_in' LIMIT 1`, [roomId]
    );
    if (currentBookings.length || currentWalkins.length) throw httpError("A current guest stay controls this unit status.", 409);
    await db.execute(
        `INSERT INTO staff_room_inventory (room_id, status, note, updated_by) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), note = VALUES(note), updated_by = VALUES(updated_by)`,
        [roomId, status, String(body.note || "").trim().slice(0, 500) || null, user.userId]
    );
    return { status: 200, data: { message: "Unit availability updated.", roomId, status } };
}

async function getStaffGuests() {
    await ensureCustomerTables();
    await ensureWalkinTable();
    const [customers] = await db.execute(
        `SELECT customer.user_id, customer.full_name, customer.email, customer.phone_number,
                profile.date_of_birth, profile.address, customer.created_at
         FROM users customer LEFT JOIN customer_profiles profile ON profile.user_id = customer.user_id
         WHERE customer.role = 'customer' AND customer.account_status = 'active'
         ORDER BY customer.full_name`
    );
    const [stays] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code, reservation.user_id,
                reservation.check_in, reservation.check_out, reservation.nights, reservation.total_amount,
                reservation.amount_paid, reservation.status, resort.resort_code, room_type.room_name
         FROM reservations reservation INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         ORDER BY reservation.check_in DESC, reservation.reservation_id DESC`
    );
    const groups = new Map();
    for (const row of stays) {
        const key = `${row.user_id}:${row.resort_code}`;
        if (!groups.has(key)) groups.set(key, { count: 0, nights: 0, spent: 0, last: null, active: false, inHouse: false, recent: [] });
        const group = groups.get(key);
        group.count++; group.nights += Number(row.nights || 0); group.spent += Number(row.amount_paid || 0);
        if (!group.last || String(row.check_in) > group.last) group.last = String(row.check_in).slice(0, 10);
        if (row.status === "checked_in") group.inHouse = true;
        if (["pending_payment", "pending_verification", "confirmed", "checked_in"].includes(row.status)) group.active = true;
        if (group.recent.length < 3) group.recent.push({ code: row.reservation_code, checkIn: String(row.check_in).slice(0, 10), checkOut: String(row.check_out).slice(0, 10), roomName: row.room_name, status: row.status, total: Number(row.total_amount || 0) });
    }
    const guests = [];
    for (const customer of customers) {
        const customerStays = [...groups.entries()].filter(([key]) => key.startsWith(`${customer.user_id}:`));
        if (!customerStays.length) customerStays.push([`${customer.user_id}:`, { count: 0, nights: 0, spent: 0, last: null, active: false, inHouse: false, recent: [] }]);
        for (const [key, group] of customerStays) {
            const resortCode = key.split(":")[1] || "";
            guests.push({ id: Number(customer.user_id) * 10 + resortIndex(resortCode) + 1, userId: Number(customer.user_id), name: customer.full_name, email: customer.email, phone: customer.phone_number || "", resortCode, res: resortIndex(resortCode), type: "Regular", status: group.inHouse ? "In-house" : group.active ? "Upcoming" : group.count ? "Checked-out" : "Registered", last: group.last, reservations: group.count, nights: group.nights, totalSpent: group.spent, addr: customer.address || "Not provided", dob: customer.date_of_birth ? String(customer.date_of_birth).slice(0, 10) : "Not provided", nat: "Not provided", notes: "", recent: group.recent });
        }
    }
    const [walkins] = await db.execute(
        `SELECT walkin.walkin_id, walkin.guest_name, walkin.email, walkin.phone, walkin.resort_code,
                walkin.room_name, walkin.check_in, walkin.check_out, walkin.status, walkin.amount,
                COALESCE((SELECT SUM(payment.amount) FROM staff_walkin_payments payment WHERE payment.walkin_id = walkin.walkin_id AND payment.status = 'verified'),0) AS amount_paid
         FROM staff_walkin_guests walkin ORDER BY walkin.created_at DESC`
    );
    for (const guest of walkins) guests.push({
        id: 1000000000 + Number(guest.walkin_id), walkinId: Number(guest.walkin_id), name: guest.guest_name,
        email: guest.email || "", phone: guest.phone, resortCode: guest.resort_code, res: resortIndex(guest.resort_code),
        type: "Walk-in", status: guest.status === "checked_in" ? "In-house" : guest.status === "checked_out" ? "Checked-out" : "Upcoming",
        last: String(guest.check_in).slice(0, 10), reservations: 1, nights: Math.max(1, Math.round((Date.parse(guest.check_out) - Date.parse(guest.check_in)) / 86400000)),
        totalSpent: Number(guest.amount_paid || 0), addr: "Not provided", dob: "Not provided", nat: "Not provided", notes: guest.room_name,
        recent: [{ code: `WALK-IN-${guest.walkin_id}`, checkIn: String(guest.check_in).slice(0, 10), checkOut: String(guest.check_out).slice(0, 10), roomName: guest.room_name, status: guest.status, total: Number(guest.amount || 0) }]
    });
    guests.sort((a, b) => String(b.last || "").localeCompare(String(a.last || "")) || a.name.localeCompare(b.name));
    return { guests };
}

async function listStaffPublicContent(type) {
    await ensurePublicContentTable();
    const [rows] = await db.execute(
        `SELECT content.*, resort.resort_code, resort.resort_name FROM resort_public_content content
         INNER JOIN resorts resort ON resort.resort_id = content.resort_id
         WHERE content.content_type = ? ORDER BY resort.resort_code, content.name`, [type]
    );
    return { items: rows.map(normalizeContentRow) };
}

async function saveStaffPublicContent(type, id, body) {
    await ensurePublicContentTable();
    const name = String(body.name || "").trim();
    const resortCode = String(body.resortCode || "").trim();
    const allowedStatus = type === "amenity" ? ["available", "maintenance", "unavailable"] : ["planned", "upcoming", "ongoing", "completed"];
    const status = String(body.status || (type === "amenity" ? "available" : "planned")).toLowerCase();
    if (name.length < 2 || name.length > 180 || !["wavefront", "villa_cruz"].includes(resortCode) || !allowedStatus.includes(status)) throw httpError("Complete the item details correctly.");
    const [resorts] = await db.execute("SELECT resort_id FROM resorts WHERE resort_code = ? LIMIT 1", [resortCode]);
    if (!resorts.length) throw httpError("Resort not found.", 404);
    const date = value => value ? String(value).slice(0, 10) : null;
    const time = value => value ? String(value).slice(0, 5) : null;
    const values = [Number(resorts[0].resort_id), type, name, String(body.category || "").trim().slice(0, 80), String(body.description || "").trim(), String(body.image || "").trim() || null, status, body.publicVisible === false ? 0 : 1, Math.max(0, Number(body.fee || 0)), String(body.feeUnit || "Complimentary").slice(0, 40), date(body.startDate), date(body.endDate || body.startDate), time(body.startTime), time(body.endTime), String(body.recurrence || "One-time").slice(0, 30), body.minGuests === "" || body.minGuests == null ? null : Math.max(0, Number(body.minGuests)), body.maxGuests === "" || body.maxGuests == null ? null : Math.max(0, Number(body.maxGuests)), JSON.stringify(body.details && typeof body.details === "object" ? body.details : {})];
    if (!Number.isFinite(values[8]) || (values[15] !== null && !Number.isSafeInteger(values[15])) || (values[16] !== null && !Number.isSafeInteger(values[16]))) throw httpError("Enter a valid fee and guest range.");
    if (id) {
        const [result] = await db.execute(
            `UPDATE resort_public_content SET resort_id=?, content_type=?, name=?, category=?, description=?, image_path=?, status=?, public_visible=?, fee=?, fee_unit=?, start_date=?, end_date=?, start_time=?, end_time=?, recurrence=?, min_guests=?, max_guests=?, details=? WHERE content_id=? AND content_type=?`, [...values, id, type]
        );
        if (!result.affectedRows) throw httpError("Item not found.", 404);
        return { status: 200, data: { message: "Content updated.", id: Number(id) } };
    }
    const [result] = await db.execute(
        `INSERT INTO resort_public_content (resort_id, content_type, name, category, description, image_path, status, public_visible, fee, fee_unit, start_date, end_date, start_time, end_time, recurrence, min_guests, max_guests, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, values
    );
    return { status: 201, data: { message: "Content added.", id: Number(result.insertId) } };
}

async function deleteStaffPublicContent(type, id) {
    await ensurePublicContentTable();
    const [result] = await db.execute("DELETE FROM resort_public_content WHERE content_id = ? AND content_type = ?", [id, type]);
    if (!result.affectedRows) throw httpError("Item not found.", 404);
    return { status: 200, data: { message: "Content deleted." } };
}

async function getStaffAvailability(url) {
    const resortCode = String(url.searchParams.get("resortCode") || "").trim();
    if (!["wavefront", "villa_cruz"].includes(resortCode)) throw httpError("Choose a valid resort.");
    if (resortCode === "villa_cruz") await ensureVillaCruzCatalog();
    await ensureWalkinTable();
    await ensureRoomInventoryTable();
    const stay = validateStayDates(url.searchParams.get("checkIn"), url.searchParams.get("checkOut"));
    const [rows] = await db.execute(
        `SELECT room.room_id, type.room_type_id, type.room_name, type.max_guests,
                type.price_per_night, type.rate_unit,
                resort.entrance_fee_per_guest, resort.entrance_fee_child
         FROM rooms room
         INNER JOIN room_types type ON type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = type.resort_id
         WHERE room.is_active = TRUE AND type.is_active = TRUE AND resort.is_active = TRUE
           AND NOT EXISTS (SELECT 1 FROM staff_room_inventory inventory WHERE inventory.room_id = room.room_id AND inventory.status <> 'available')
           AND resort.resort_code = ?
           AND (? = 'villa_cruz' OR LOWER(type.room_name) NOT LIKE '%pool%')
           AND NOT EXISTS (
               SELECT 1 FROM reservations booked
               WHERE booked.room_id = room.room_id
                 AND booked.check_in < ? AND booked.check_out > ?
                 AND booked.status IN ('pending_payment','pending_verification','confirmed','checked_in')
           )
           AND NOT EXISTS (
               SELECT 1 FROM staff_walkin_guests walkin
               WHERE walkin.room_id = room.room_id
                 AND walkin.check_in < ? AND walkin.check_out > ?
                 AND walkin.status IN ('checked_in','pending_payment','pending')
           )
         ORDER BY type.room_name, room.room_id`,
        [resortCode, resortCode, stay.checkOut, stay.checkIn, stay.checkOut, stay.checkIn]
    );
    const roomTypes = new Map();
    for (const row of rows) {
        const id = Number(row.room_type_id);
        if (!roomTypes.has(id)) {
            roomTypes.set(id, {
                roomTypeId: id,
                roomName: row.room_name,
                maxGuests: row.max_guests === null ? null : Number(row.max_guests),
                rate: row.price_per_night === null ? null : Number(row.price_per_night),
                rateUnit: row.rate_unit === "day" ? "day" : "night",
                entranceFeeAdult: Number(row.entrance_fee_per_guest || 0),
                entranceFeeChild: Number(row.entrance_fee_child ?? row.entrance_fee_per_guest ?? 0),
                units: []
            });
        }
        roomTypes.get(id).units.push({ roomId: Number(row.room_id), label: `Unit ${row.room_id}` });
    }
    return { checkIn: stay.checkIn, checkOut: stay.checkOut, nights: stay.nights, roomTypes: [...roomTypes.values()] };
}

async function getStaffReservations() {
    const [rows] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code,
                reservation.check_in, reservation.check_out, reservation.adults,
                reservation.children, reservation.nights, reservation.total_amount,
                reservation.amount_paid, reservation.balance_due, reservation.status,
                reservation.created_at, customer.full_name, customer.email,
                customer.phone_number, room_type.room_name,
                resort.resort_code, resort.resort_name,
                payment.payment_method, payment.payment_type,
                payment.reference_number AS payment_reference,
                payment.amount AS last_payment_amount,
                payment.status AS payment_status
         FROM reservations reservation
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         LEFT JOIN payments payment ON payment.payment_id = (
             SELECT latest.payment_id FROM payments latest
             WHERE latest.reservation_id = reservation.reservation_id
             ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
         )
         ORDER BY reservation.created_at DESC`
    );
    return {
        status: 200,
        data: {
            reservations: rows.map(row => ({
                ...row,
                reservation_id: Number(row.reservation_id),
                adults: Number(row.adults),
                children: Number(row.children),
                nights: Number(row.nights),
                total_amount: Number(row.total_amount),
                amount_paid: Number(row.amount_paid),
                balance_due: Number(row.balance_due)
            }))
        }
    };
}

async function updateStaffReservationStatus(reservationId, body) {
    const allowed = new Set(["pending_payment", "pending_verification", "confirmed", "checked_in", "completed", "cancelled", "expired"]);
    const status = String(body.status || "").trim();
    if (!allowed.has(status)) throw httpError("Select a valid reservation status.");
    const [result] = await db.execute(
        "UPDATE reservations SET status = ?, hold_expires_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE reservation_id = ?",
        [status, reservationId]
    );
    if (result.affectedRows === 0) throw httpError("Reservation not found.", 404);
    return { status: 200, data: { message: "Reservation status updated.", reservationId, status } };
}

async function getStaffWalkins() {
    await ensureWalkinTable();
    const [rows] = await db.execute(
        `SELECT walkin.*, resort.resort_name,
                COALESCE((SELECT SUM(payment.amount) FROM staff_walkin_payments payment
                          WHERE payment.walkin_id = walkin.walkin_id AND payment.status = 'verified'), 0) AS amount_paid
         FROM staff_walkin_guests walkin
         LEFT JOIN resorts resort ON resort.resort_code = walkin.resort_code
         ORDER BY walkin.created_at DESC`
    );
    return {
        status: 200,
        data: {
            walkins: rows.map(row => ({
                ...row,
                walkin_id: Number(row.walkin_id),
                adults: Number(row.adults),
                children: Number(row.children),
                amount: Number(row.amount),
                amount_paid: Number(row.amount_paid || 0),
                balance_due: Math.max(0, Number(row.amount) - Number(row.amount_paid || 0))
            }))
        }
    };
}

async function getStaffPayments() {
    await ensureWalkinTable();
    const [reservationRows] = await db.execute(
        `SELECT payment.payment_id AS id,
                COALESCE(NULLIF(payment.reference_number, ''), CONCAT('PAY-', payment.payment_id)) AS reference,
                reservation.reservation_id, reservation.reservation_code,
                customer.full_name AS guest_name, customer.email AS email, customer.phone_number AS phone,
                room_type.room_name, resort.resort_code, resort.resort_name,
                payment.payment_type, payment.amount, payment.payment_method,
                payment.status, payment.reference_number, payment.submitted_at,
                reservation.status AS reservation_status
         FROM payments payment
         INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         ORDER BY payment.submitted_at DESC, payment.payment_id DESC`
    );
    const [walkinRows] = await db.execute(
        `SELECT payment.walkin_payment_id AS id, payment.payment_reference AS reference,
                NULL AS reservation_id, payment.payment_reference AS reservation_code,
                walkin.guest_name, walkin.email AS email, walkin.phone, walkin.room_name,
                resort.resort_code, resort.resort_name,
                'walk-in' AS payment_type, payment.amount, payment.payment_method,
                payment.status, payment.reference_number, payment.submitted_at,
                walkin.walkin_id, walkin.status AS reservation_status
         FROM staff_walkin_payments payment
         INNER JOIN staff_walkin_guests walkin ON walkin.walkin_id = payment.walkin_id
         LEFT JOIN resorts resort ON resort.resort_code = walkin.resort_code
         ORDER BY payment.submitted_at DESC, payment.walkin_payment_id DESC`
    );
    const transactions = [...reservationRows, ...walkinRows]
        .map(row => ({
            ...row,
            id: Number(row.id),
            reservation_id: row.reservation_id === null ? null : Number(row.reservation_id),
            walkin_id: row.walkin_id === undefined ? null : Number(row.walkin_id),
            amount: Number(row.amount)
        }))
        .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
    return { status: 200, data: { transactions } };
}

// The administrator workspace is assembled from the same persisted records used
// by the customer and staff views.  It deliberately contains no demo fixtures.
async function getAdminWorkspace() {
    await Promise.all([ensureWalkinTable(), ensureRoomInventoryTable(), ensurePublicContentTable(), ensureStaffReportTable()]);
    const [reservationResult, roomResult, guestResult, paymentResult, roomTypeResult, amenityResult, eventResult, walkinResult] = await Promise.all([
        getStaffReservations(), getStaffRooms(), getStaffGuests(), getStaffPayments(), getAdminRoomTypes(),
        listStaffPublicContent("amenity"), listStaffPublicContent("event"), getStaffWalkins()
    ]);
    const [staffRows] = await db.execute(
        `SELECT user_id, full_name, email, phone_number, role, account_status, created_at, email_verified
         FROM users WHERE role IN ('admin','staff') ORDER BY role, full_name`
    );
    const [customerRows] = await db.execute(
        `SELECT customer.user_id, customer.full_name, customer.email, customer.phone_number,
                customer.account_status, customer.created_at,
                COUNT(reservation.reservation_id) AS reservation_count,
                COALESCE(SUM(reservation.amount_paid),0) AS amount_spent,
                MAX(reservation.check_in) AS last_reservation
         FROM users customer LEFT JOIN reservations reservation ON reservation.user_id = customer.user_id
         WHERE customer.role = 'customer'
         GROUP BY customer.user_id, customer.full_name, customer.email, customer.phone_number,
                  customer.account_status, customer.created_at
         ORDER BY customer.created_at DESC`
    );
    const [reportRows] = await db.execute(
        `SELECT report.report_id, report.report_type, report.resort_code, report.date_from, report.date_to,
                report.status, report.submitted_at, report.review_note, submitter.full_name AS submitted_by_name
         FROM staff_report_submissions report LEFT JOIN users submitter ON submitter.user_id = report.submitted_by
         ORDER BY report.submitted_at DESC LIMIT 100`
    );
    const reservations = reservationResult.data.reservations.map(row => ({
        id: Number(row.reservation_id), userId: Number(row.user_id), reference: row.reservation_code, source: "online",
        guestName: row.full_name, email: row.email, phone: row.phone_number || "",
        resortCode: row.resort_code, resortName: row.resort_name, roomName: row.room_name,
        checkIn: String(row.check_in).slice(0, 10), checkOut: String(row.check_out).slice(0, 10),
        adults: Number(row.adults), children: Number(row.children), nights: Number(row.nights),
        total: Number(row.total_amount), paid: Number(row.amount_paid), balance: Number(row.balance_due),
        status: row.status, createdAt: row.created_at, paymentStatus: row.payment_status || "unpaid"
    }));
    const walkins = walkinResult.data.walkins.map(row => ({
        id: Number(row.walkin_id), reference: `WALK-IN-${row.walkin_id}`, source: "walk-in",
        guestName: row.guest_name, email: row.email || "", phone: row.phone,
        resortCode: row.resort_code, resortName: row.resort_name || "", roomName: row.room_name,
        checkIn: String(row.check_in).slice(0, 10), checkOut: String(row.check_out).slice(0, 10),
        adults: Number(row.adults), children: Number(row.children), nights: Math.max(1, Math.round((Date.parse(row.check_out) - Date.parse(row.check_in)) / 86400000)),
        total: Number(row.amount), paid: Number(row.amount_paid), balance: Number(row.balance_due),
        status: row.status, createdAt: row.created_at, paymentStatus: Number(row.balance_due) <= 0 ? "paid" : Number(row.amount_paid) ? "partial" : "unpaid"
    }));
    const units = roomResult.units;
    const payments = paymentResult.data.transactions.map(row => ({
        ...row, id: Number(row.id), amount: Number(row.amount), guestName: row.guest_name,
        reservationReference: row.reservation_code, resortCode: row.resort_code,
        paymentMethod: row.payment_method, referenceNumber: row.reference_number || row.reference,
        date: row.submitted_at, source: row.walkin_id ? "walk-in" : "online"
    }));
    const verifiedRevenue = payments.filter(row => row.status === "verified").reduce((sum, row) => sum + row.amount, 0);
    const today = new Date().toISOString().slice(0, 10);
    const todayReservations = reservations.filter(row => row.createdAt && String(row.createdAt).slice(0, 10) === today).length
        + walkins.filter(row => row.createdAt && String(row.createdAt).slice(0, 10) === today).length;
    const occupied = units.filter(row => row.status === "Occupied").length;
    const reserved = units.filter(row => row.status === "Reserved").length;
    const available = units.filter(row => row.status === "Available").length;
    const activity = [
        ...reservations.map(row => ({ title: "Reservation " + row.status.replaceAll("_", " "), detail: `${row.guestName} · ${row.roomName}`, at: row.createdAt, type: "reservation" })),
        ...walkins.map(row => ({ title: "Walk-in " + row.status.replaceAll("_", " "), detail: `${row.guestName} · ${row.roomName}`, at: row.createdAt, type: "walk-in" })),
        ...payments.map(row => ({ title: "Payment " + row.status, detail: `${row.guest_name} · ₱${row.amount.toLocaleString("en-PH")}`, at: row.submitted_at, type: "payment" }))
    ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 30);
    return {
        dashboard: { totalReservations: reservations.length + walkins.length, totalGuests: customerRows.length + walkins.length,
            verifiedRevenue, totalUnits: units.length, occupied, reserved, available,
            todayReservations, checkedIn: reservations.filter(row => row.status === "checked_in").length + walkins.filter(row => row.status === "checked_in").length,
            activity },
        reservations: [...reservations, ...walkins].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
        rooms: units, roomTypes: roomTypeResult, guests: guestResult.guests, payments,
        amenities: amenityResult.items, events: eventResult.items,
        customers: customerRows.map(row => ({ id: Number(row.user_id), name: row.full_name, email: row.email, phone: row.phone_number || "", status: row.account_status === 'active' ? 'active' : row.account_status === 'pending' ? 'pending' : 'inactive', joined: row.created_at, reservations: Number(row.reservation_count || 0), spent: Number(row.amount_spent || 0), lastReservation: row.last_reservation ? String(row.last_reservation).slice(0, 10) : '' })),
        staff: staffRows.map(row => ({ id: Number(row.user_id), name: row.full_name, email: row.email, phone: row.phone_number || "", role: row.role, status: row.account_status === 'active' ? 'active' : 'inactive', joined: row.created_at, verified: Boolean(row.email_verified) })),
        reports: reportRows.map(row => ({ ...row, report_id: Number(row.report_id) })),
        paymentMethods: [...new Set(['gcash', 'maya', 'bank_transfer', 'card', 'cash', ...payments.map(row => String(row.payment_method || "").toLowerCase()).filter(Boolean)])],
        generatedAt: new Date().toISOString()
    };
}

async function decideAdminPayment(user, paymentId, body) {
    const status = String(body.status || '').toLowerCase();
    if (!['verified', 'rejected'].includes(status)) throw httpError('Choose verified or rejected.');
    if (body.source === 'walk-in') {
        await ensureWalkinTable();
        const [rows] = await db.execute('SELECT walkin_payment_id, walkin_id, status FROM staff_walkin_payments WHERE walkin_payment_id = ? LIMIT 1', [paymentId]);
        if (!rows.length) throw httpError('Walk-in payment not found.', 404);
        if (rows[0].status !== 'pending') throw httpError('Only pending walk-in payments can be reviewed.', 409);
        await db.execute('UPDATE staff_walkin_payments SET status = ?, verified_at = IF(? = \'verified\', NOW(), NULL) WHERE walkin_payment_id = ?', [status, status, paymentId]);
        if (status === 'verified') await db.execute(
            `UPDATE staff_walkin_guests SET status = IF(check_in <= CURRENT_DATE(), 'checked_in', 'pending')
             WHERE walkin_id = ? AND status IN ('pending','pending_payment')`, [rows[0].walkin_id]
        );
        return { status: 200, data: { message: `Walk-in payment ${status}.`, paymentId } };
    }
    const [rows] = await db.execute('SELECT reservation_id FROM payments WHERE payment_id = ? LIMIT 1', [paymentId]);
    if (!rows.length) throw httpError('Payment not found.', 404);
    const result = await decideReservationPayment(user, Number(rows[0].reservation_id), { decision: status === 'verified' ? 'verify' : 'reject' });
    return result;
}

async function updateAdminAccount(currentUser, userId, body) {
    const [rows] = await db.execute('SELECT user_id, role, email_verified FROM users WHERE user_id = ? LIMIT 1', [userId]);
    if (!rows.length) throw httpError('Account not found.', 404);
    const existing = rows[0];
    const role = String(body.role || existing.role).toLowerCase();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const status = String(body.status || 'active').toLowerCase();
    if (!['admin','staff','customer'].includes(role) || name.length < 2 || name.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length > 25 ||
        !['active','inactive'].includes(status)) throw httpError('Enter valid account details and status.');
    if (userId === currentUser.userId && status !== 'active') throw httpError('You cannot deactivate your own administrator account.');
    if (existing.role === 'customer' && role === 'customer' && status === 'active' && !existing.email_verified) {
        throw httpError('The customer must verify their email before the account can be activated.', 409);
    }
    await db.execute('UPDATE users SET full_name = ?, email = ?, phone_number = ?, role = ?, account_status = ? WHERE user_id = ?',
        [name, email, phone || null, role, status === 'active' ? 'active' : 'pending', userId]);
    return { status: 200, data: { message: 'Account updated.', userId } };
}

async function ensureAdminSettingsTable() {
    if (!adminSettingsReady) {
        adminSettingsReady = db.execute(
            `CREATE TABLE IF NOT EXISTS admin_settings (
                settings_id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
                settings_json JSON NOT NULL,
                updated_by BIGINT UNSIGNED NULL,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                CONSTRAINT fk_admin_settings_user FOREIGN KEY (updated_by) REFERENCES users(user_id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
        ).catch(error => { adminSettingsReady = null; throw error; });
    }
    await adminSettingsReady;
}

async function ensureAdminAuditTable() {
    if (!adminAuditReady) {
        adminAuditReady = db.execute(
            `CREATE TABLE IF NOT EXISTS admin_audit_logs (
                audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                user_id BIGINT UNSIGNED NULL,
                action VARCHAR(24) NOT NULL,
                module VARCHAR(80) NOT NULL,
                description VARCHAR(500) NOT NULL,
                ip_address VARCHAR(64) NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (audit_id),
                KEY idx_admin_audit_created (created_at),
                KEY idx_admin_audit_module (module),
                CONSTRAINT fk_admin_audit_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
        ).catch(error => { adminAuditReady = null; throw error; });
    }
    await adminAuditReady;
}

async function recordAdminAudit(user, req, action, module, description) {
    try {
        await ensureAdminAuditTable();
        await db.execute(
            `INSERT INTO admin_audit_logs (user_id, action, module, description, ip_address)
             VALUES (?, ?, ?, ?, ?)`,
            [user.userId, String(action).toUpperCase().slice(0, 24), String(module).slice(0, 80),
                String(description).slice(0, 500), String(req.socket?.remoteAddress || '').slice(0, 64) || null]
        );
    } catch (error) {
        console.error('Admin audit record could not be saved:', error.message);
    }
}

async function getAdminAuditLogs() {
    await ensureAdminAuditTable();
    const [rows] = await db.execute(
        `SELECT audit.audit_id, audit.action, audit.module, audit.description, audit.ip_address,
                audit.created_at, actor.full_name AS user_name, actor.role AS user_role
         FROM admin_audit_logs audit LEFT JOIN users actor ON actor.user_id = audit.user_id
         ORDER BY audit.created_at DESC, audit.audit_id DESC LIMIT 1000`
    );
    return rows.map(row => ({
        id: Number(row.audit_id), action: row.action, module: row.module,
        description: row.description, ip: row.ip_address || '—', at: row.created_at,
        userName: row.user_name || 'Removed account', userRole: row.user_role || 'Unknown'
    }));
}

async function ensureStaffReportTable() {
    if (!reportTablesReady) {
        reportTablesReady = db.execute(
            `CREATE TABLE IF NOT EXISTS staff_report_submissions (
                report_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                report_type VARCHAR(80) NOT NULL,
                resort_code VARCHAR(30) NOT NULL DEFAULT 'all',
                date_from DATE NOT NULL,
                date_to DATE NOT NULL,
                snapshot JSON NOT NULL,
                status ENUM('pending','reviewed','approved','returned') NOT NULL DEFAULT 'pending',
                submitted_by BIGINT UNSIGNED NULL,
                reviewed_by BIGINT UNSIGNED NULL,
                review_note VARCHAR(1000) NULL,
                submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                reviewed_at TIMESTAMP NULL,
                PRIMARY KEY (report_id),
                KEY idx_staff_report_status_date (status, submitted_at),
                CONSTRAINT fk_staff_report_submitter FOREIGN KEY (submitted_by) REFERENCES users(user_id) ON DELETE SET NULL,
                CONSTRAINT fk_staff_report_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
            ) ENGINE=InnoDB`
        ).catch(error => { reportTablesReady = null; throw error; });
    }
    await reportTablesReady;
}

function reportDate(value, field) {
    const date = String(value || "");
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        throw httpError(`Enter a valid ${field} date.`);
    }
    return date;
}

async function buildStaffReportSnapshot(query) {
    const from = reportDate(query.from, "start");
    const to = reportDate(query.to, "end");
    const start = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T00:00:00Z`);
    if (end < start) throw httpError("The report end date must be on or after the start date.");
    const dayCount = Math.round((end - start) / 86400000) + 1;
    if (dayCount > 366) throw httpError("Choose a date range of one year or less.");
    const resortCode = String(query.resortCode || "all").trim().toLowerCase();
    if (!["all", "wavefront", "villa_cruz"].includes(resortCode)) throw httpError("Choose a valid resort.");
    await ensureWalkinTable();
    const resortSql = resortCode === "all" ? "" : " AND resort.resort_code = ?";
    const args = resortCode === "all" ? [from, to] : [from, to, resortCode];

    const [reservationStats] = await db.execute(
        `SELECT COUNT(*) AS reservations, COALESCE(SUM(reservation.adults + reservation.children),0) AS guests,
                COALESCE(SUM(reservation.nights),0) AS nights, COALESCE(SUM(reservation.total_amount),0) AS booked_revenue
         FROM reservations reservation
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         WHERE DATE(reservation.created_at) BETWEEN ? AND ? AND reservation.status NOT IN ('cancelled','expired')${resortSql}`,
        args
    );
    const walkinResortSql = resortCode === "all" ? "" : " AND walkin.resort_code = ?";
    const walkinArgs = resortCode === "all" ? [from, to] : [from, to, resortCode];
    const [walkinStats] = await db.execute(
        `SELECT COUNT(*) AS reservations, COALESCE(SUM(walkin.adults + walkin.children),0) AS guests,
                COALESCE(SUM(GREATEST(DATEDIFF(walkin.check_out, walkin.check_in),1)),0) AS nights,
                COALESCE(SUM(walkin.amount),0) AS booked_revenue
         FROM staff_walkin_guests walkin
         WHERE DATE(walkin.created_at) BETWEEN ? AND ?${walkinResortSql}`,
        walkinArgs
    );

    const [onlineRevenue] = await db.execute(
        `SELECT COALESCE(SUM(payment.amount),0) AS amount
         FROM payments payment
         INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${resortSql}`,
        args
    );
    const [walkinRevenue] = await db.execute(
        `SELECT COALESCE(SUM(payment.amount),0) AS amount
         FROM staff_walkin_payments payment
         INNER JOIN staff_walkin_guests walkin ON walkin.walkin_id = payment.walkin_id
         WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${walkinResortSql}`,
        walkinArgs
    );
    const [onlineTrend] = await db.execute(
        `SELECT DATE(COALESCE(payment.verified_at,payment.submitted_at)) AS day, SUM(payment.amount) AS amount
         FROM payments payment
         INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${resortSql}
         GROUP BY DATE(COALESCE(payment.verified_at,payment.submitted_at))`, args
    );
    const [walkinTrend] = await db.execute(
        `SELECT DATE(COALESCE(payment.verified_at,payment.submitted_at)) AS day, SUM(payment.amount) AS amount
         FROM staff_walkin_payments payment
         INNER JOIN staff_walkin_guests walkin ON walkin.walkin_id = payment.walkin_id
         WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${walkinResortSql}
         GROUP BY DATE(COALESCE(payment.verified_at,payment.submitted_at))`, walkinArgs
    );
    const [topRows] = await db.execute(
        `SELECT unit_name, unit_type, SUM(nights) AS nights, SUM(revenue) AS revenue FROM (
            SELECT room_type.room_name AS unit_name,
                   CASE WHEN LOWER(room_type.room_name) REGEXP 'cottage|villa|house|nipa|hut' OR room_type.rate_unit = 'day' THEN 'Cottage' ELSE 'Room' END AS unit_type,
                   reservation.nights AS nights, reservation.total_amount AS revenue
            FROM reservations reservation
            INNER JOIN rooms room ON room.room_id = reservation.room_id
            INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
            INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
            WHERE DATE(reservation.created_at) BETWEEN ? AND ? AND reservation.status NOT IN ('cancelled','expired')${resortSql}
            UNION ALL
            SELECT walkin.room_name AS unit_name, 'Walk-in' AS unit_type,
                   GREATEST(DATEDIFF(walkin.check_out,walkin.check_in),1) AS nights, walkin.amount AS revenue
            FROM staff_walkin_guests walkin
            WHERE DATE(walkin.created_at) BETWEEN ? AND ?${walkinResortSql}
         ) unit_sales GROUP BY unit_name, unit_type ORDER BY revenue DESC LIMIT 8`,
        [...args, ...walkinArgs]
    );
    const [onlineTransactions] = await db.execute(
        `SELECT COALESCE(NULLIF(payment.reference_number,''),CONCAT('PAY-',payment.payment_id)) AS reference,
                customer.full_name AS guest_name, payment.amount, payment.status, payment.payment_method,
                COALESCE(payment.verified_at,payment.submitted_at) AS paid_at, resort.resort_code
         FROM payments payment
         INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         WHERE DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${resortSql}
         ORDER BY COALESCE(payment.verified_at,payment.submitted_at) DESC LIMIT 8`, args
    );
    const [walkinTransactions] = await db.execute(
        `SELECT payment.payment_reference AS reference, walkin.guest_name, payment.amount, payment.status,
                payment.payment_method, COALESCE(payment.verified_at,payment.submitted_at) AS paid_at, walkin.resort_code
         FROM staff_walkin_payments payment
         INNER JOIN staff_walkin_guests walkin ON walkin.walkin_id = payment.walkin_id
         WHERE DATE(COALESCE(payment.verified_at,payment.submitted_at)) BETWEEN ? AND ?${walkinResortSql}
         ORDER BY COALESCE(payment.verified_at,payment.submitted_at) DESC LIMIT 8`, walkinArgs
    );

    const rs = reservationStats[0] || {};
    const ws = walkinStats[0] || {};
    const reservationCount = Number(rs.reservations || 0), walkinCount = Number(ws.reservations || 0);
    const totalNights = Number(rs.nights || 0) + Number(ws.nights || 0);
    const revenueSources = [
        { name: "Online Reservations", value: Number(onlineRevenue[0]?.amount || 0), color: "#0f5a32" },
        { name: "Walk-in Payments", value: Number(walkinRevenue[0]?.amount || 0), color: "#2563eb" }
    ];
    const daily = new Map();
    for (const row of [...onlineTrend, ...walkinTrend]) {
        const key = row.day instanceof Date ? row.day.toISOString().slice(0, 10) : String(row.day).slice(0, 10);
        daily.set(key, (daily.get(key) || 0) + Number(row.amount || 0));
    }
    const trend = Array.from({ length: dayCount }, (_, index) => {
        const day = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10);
        return { day, amount: daily.get(day) || 0 };
    });
    const transactions = [...onlineTransactions, ...walkinTransactions]
        .map(row => ({ ...row, amount: Number(row.amount), paid_at: row.paid_at }))
        .sort((a,b) => new Date(b.paid_at) - new Date(a.paid_at)).slice(0, 8);
    const totalReservations = reservationCount + walkinCount;
    return {
        filters: { from, to, resortCode },
        summary: {
            reservations: totalReservations,
            onlineReservations: reservationCount,
            walkIns: walkinCount,
            guests: Number(rs.guests || 0) + Number(ws.guests || 0),
            roomNights: totalNights,
            revenue: revenueSources.reduce((sum, item) => sum + item.value, 0),
            averageRevenuePerNight: totalNights ? revenueSources.reduce((sum, item) => sum + item.value, 0) / totalNights : 0
        },
        trend,
        revenueSources,
        reservationSources: [
            { name: "Online Reservations", count: reservationCount },
            { name: "Walk-in Guests", count: walkinCount }
        ].map(item => ({ ...item, percentage: totalReservations ? item.count / totalReservations * 100 : 0 })),
        topUnits: topRows.map(row => ({ name: row.unit_name, type: row.unit_type, nights: Number(row.nights), revenue: Number(row.revenue) })),
        recentTransactions: transactions
    };
}

async function getStaffReportSubmissions(user) {
    await ensureStaffReportTable();
    const [rows] = await db.execute(
        `SELECT report.report_id, report.report_type, report.resort_code, report.date_from, report.date_to,
                report.snapshot, report.status, report.review_note, report.submitted_at, report.reviewed_at,
                submitter.full_name AS submitted_by_name, reviewer.full_name AS reviewed_by_name
         FROM staff_report_submissions report
         LEFT JOIN users submitter ON submitter.user_id = report.submitted_by
         LEFT JOIN users reviewer ON reviewer.user_id = report.reviewed_by
         WHERE report.submitted_by = ? ORDER BY report.submitted_at DESC LIMIT 100`, [user.userId]
    );
    return rows.map(row => ({ ...row, report_id: Number(row.report_id), snapshot: parseJsonColumn(row.snapshot, {}) }));
}

async function getAdminStaffReportSubmissions() {
    await ensureStaffReportTable();
    const [rows] = await db.execute(
        `SELECT report.report_id, report.report_type, report.resort_code, report.date_from, report.date_to,
                report.snapshot, report.status, report.review_note, report.submitted_at, report.reviewed_at,
                submitter.full_name AS submitted_by_name, reviewer.full_name AS reviewed_by_name
         FROM staff_report_submissions report
         LEFT JOIN users submitter ON submitter.user_id = report.submitted_by
         LEFT JOIN users reviewer ON reviewer.user_id = report.reviewed_by
         ORDER BY FIELD(report.status,'pending','reviewed','returned','approved'), report.submitted_at DESC LIMIT 300`
    );
    return rows.map(row => ({ ...row, report_id: Number(row.report_id), snapshot: parseJsonColumn(row.snapshot, {}) }));
}

async function reviewStaffReport(user, reportId, body) {
    const status = String(body.status || "").trim();
    const note = String(body.note || "").trim();
    if (!["reviewed", "approved", "returned"].includes(status)) throw httpError("Choose reviewed, approved, or returned.");
    if (note.length > 1000) throw httpError("Review notes must be 1000 characters or fewer.");
    const [result] = await db.execute(
        `UPDATE staff_report_submissions SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
         WHERE report_id = ?`, [status, note || null, user.userId, reportId]
    );
    if (!result.affectedRows) throw httpError("Report submission not found.", 404);
    return { status: 200, data: { message: "Report review saved.", reportId, status } };
}

async function ensureStaffNotificationTable() {
    if (!notificationTablesReady) {
        notificationTablesReady = db.execute(
            `CREATE TABLE IF NOT EXISTS staff_notification_reads (
                user_id BIGINT UNSIGNED NOT NULL,
                notification_key VARCHAR(190) NOT NULL,
                read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, notification_key),
                KEY idx_staff_notification_read_at (user_id, read_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
        ).catch(error => { notificationTablesReady = null; throw error; });
    }
    await notificationTablesReady;
}

function notificationTimestamp(value) {
    if (value instanceof Date) return value.toISOString();
    return String(value || "").replace(" ", "T");
}

async function getStaffNotifications(user) {
    await Promise.all([ensureStaffNotificationTable(), ensureWalkinTable(), ensureRoomInventoryTable(), ensurePublicContentTable(), ensureReviewTable()]);
    const [reservations] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code, reservation.check_in, reservation.check_out,
                reservation.adults, reservation.children, reservation.status, reservation.total_amount, reservation.created_at, reservation.updated_at,
                customer.full_name AS guest_name, room_type.room_name, resort.resort_name, resort.resort_code,
                payment.status AS payment_status, payment.reference_number AS payment_reference, payment.amount AS payment_amount
         FROM reservations reservation
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         LEFT JOIN payments payment ON payment.payment_id = (
             SELECT latest.payment_id FROM payments latest WHERE latest.reservation_id = reservation.reservation_id
             ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
         )
         ORDER BY reservation.created_at DESC LIMIT 60`
    );
    const [walkins] = await db.execute(
        `SELECT walkin.walkin_id, walkin.guest_name, walkin.room_name, walkin.check_in, walkin.check_out,
                walkin.adults, walkin.children, walkin.amount, walkin.status, walkin.created_at, walkin.updated_at,
                resort.resort_name
         FROM staff_walkin_guests walkin LEFT JOIN resorts resort ON resort.resort_code = walkin.resort_code
         ORDER BY walkin.created_at DESC LIMIT 40`
    );
    const [reservationPayments] = await db.execute(
        `SELECT payment.payment_id, payment.reference_number, payment.amount, payment.payment_method, payment.status,
                payment.submitted_at, reservation.reservation_code, customer.full_name AS guest_name, resort.resort_name
         FROM payments payment
         INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         ORDER BY payment.submitted_at DESC, payment.payment_id DESC LIMIT 40`
    );
    const [walkinPayments] = await db.execute(
        `SELECT payment.walkin_payment_id, payment.payment_reference, payment.amount, payment.payment_method, payment.status,
                payment.submitted_at, walkin.guest_name, walkin.resort_code, resort.resort_name
         FROM staff_walkin_payments payment
         INNER JOIN staff_walkin_guests walkin ON walkin.walkin_id = payment.walkin_id
         LEFT JOIN resorts resort ON resort.resort_code = walkin.resort_code
         ORDER BY payment.submitted_at DESC, payment.walkin_payment_id DESC LIMIT 40`
    );
    const [events] = await db.execute(
        `SELECT content.content_id, content.name, content.category, content.description, content.start_date, content.end_date,
                content.start_time, content.end_time, content.status, content.updated_at, resort.resort_name, resort.resort_code
         FROM resort_public_content content INNER JOIN resorts resort ON resort.resort_id = content.resort_id
         WHERE content.content_type = 'event' AND content.status IN ('planned','upcoming','ongoing')
           AND (content.end_date IS NULL OR content.end_date >= CURDATE())
         ORDER BY content.start_date IS NULL, content.start_date, content.start_time LIMIT 30`
    );
    const [maintenance] = await db.execute(
        `SELECT inventory.room_id, inventory.status, inventory.note, inventory.updated_at,
                room_type.room_name, resort.resort_name, resort.resort_code
         FROM staff_room_inventory inventory
         INNER JOIN rooms room ON room.room_id = inventory.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         ORDER BY inventory.updated_at DESC LIMIT 30`
    );
    const [reviews] = await db.execute(
        `SELECT review.review_id, review.rating, review.category, review.review_text, review.created_at,
                customer.full_name AS guest_name, resort.resort_name, resort.resort_code
         FROM resort_reviews review INNER JOIN users customer ON customer.user_id = review.user_id
         INNER JOIN resorts resort ON resort.resort_id = review.resort_id
         ORDER BY review.created_at DESC, review.review_id DESC LIMIT 30`
    );
    const notifications = [];
    const add = item => notifications.push({ ...item, createdAt: notificationTimestamp(item.createdAt) });
    for (const row of reservations) {
        const pending = row.status === "pending_verification" || row.status === "pending_payment";
        const title = pending ? "New reservation needs attention" : ({ confirmed: "Reservation confirmed", checked_in: "Guest checked in", completed: "Reservation completed", cancelled: "Reservation cancelled", expired: "Reservation expired" }[row.status] || "Reservation updated");
        add({ id: `reservation:${row.reservation_id}:${notificationTimestamp(row.updated_at)}`, title, message: `${row.guest_name} · ${row.room_name} at ${row.resort_name} · ${String(row.status).replaceAll("_", " ")}.`, type: "Reservation", priority: pending ? "High" : "Medium", createdAt: row.updated_at || row.created_at, link: "bookings.html", action: "View Reservations", info: [["Reservation Reference", row.reservation_code], ["Guest Name", row.guest_name], ["Resort", row.resort_name], ["Unit", row.room_name], ["Check-in", String(row.check_in).slice(0, 10)], ["Check-out", String(row.check_out).slice(0, 10)], ["Guests", `${Number(row.adults)} Adults, ${Number(row.children)} Children`], ["Reservation Status", row.status], ["Payment Status", row.payment_status || "Not recorded"], ["Amount", Number(row.total_amount)]] });
    }
    for (const row of walkins) {
        const walkinTitle = row.status === "checked_out" ? "Walk-in guest checked out" : row.status === "pending_payment" || row.status === "pending" ? "Walk-in guest payment pending" : "Walk-in guest recorded";
        add({ id: `walkin:${row.walkin_id}:${notificationTimestamp(row.updated_at)}`, title: walkinTitle, message: `${row.guest_name} · ${row.room_name}${row.resort_name ? ` at ${row.resort_name}` : ""} · ${String(row.status).replaceAll("_", " ")}.`, type: "Walk-in Guest", priority: row.status === "pending" || row.status === "pending_payment" ? "High" : "Medium", createdAt: row.updated_at || row.created_at, link: "walkin.html", action: "View Walk-in Guests", info: [["Guest Name", row.guest_name], ["Resort", row.resort_name || row.resort_code], ["Unit", row.room_name], ["Check-in", String(row.check_in).slice(0, 10)], ["Check-out", String(row.check_out).slice(0, 10)], ["Guests", `${Number(row.adults)} Adults, ${Number(row.children)} Children`], ["Status", row.status], ["Booking Amount", Number(row.amount)]] });
    }
    const paymentItem = (row, id, reference, source) => {
        const status = String(row.status || "pending").toLowerCase();
        const title = status === "verified" ? "Payment received" : status === "rejected" ? "Payment rejected" : status === "refunded" ? "Payment refunded" : "Payment pending";
        add({ id: `${source}:${id}:${status}`, title, message: `${row.guest_name} · ${reference || "Payment"} · ₱${Number(row.amount).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${status}).`, type: "Payment", priority: status === "pending" ? "High" : "Medium", createdAt: row.submitted_at, link: "payments.html", action: "View Payments", info: [["Payment Reference", reference || `PAY-${id}`], ["Guest Name", row.guest_name], ["Resort", row.resort_name || row.resort_code], ["Method", row.payment_method], ["Amount", Number(row.amount)], ["Payment Status", status], ["Reservation", row.reservation_code || "Walk-in"]] });
    };
    for (const row of reservationPayments) paymentItem(row, row.payment_id, row.reference_number, "payment");
    for (const row of walkinPayments) paymentItem(row, row.walkin_payment_id, row.payment_reference, "walkin-payment");
    for (const row of events) {
        const when = row.start_date ? `${String(row.start_date).slice(0, 10)}${row.start_time ? ` ${String(row.start_time).slice(0, 5)}` : ""}` : "Date to be confirmed";
        add({ id: `event:${row.content_id}:${notificationTimestamp(row.updated_at)}`, title: row.status === "ongoing" ? "Event in progress" : "Upcoming resort event", message: `${row.name} at ${row.resort_name} · ${when}.`, type: "Event", priority: row.status === "ongoing" ? "Medium" : "Low", createdAt: row.updated_at, link: "events.html", action: "View Events", info: [["Event", row.name], ["Category", row.category], ["Resort", row.resort_name], ["Date", when], ["End Date", row.end_date ? String(row.end_date).slice(0, 10) : "Not set"], ["Status", row.status], ["Details", row.description || "No additional details"]] });
    }
    for (const row of maintenance) {
        const type = row.status === "available" ? "Rooms & Cottages" : "Maintenance";
        const title = row.status === "maintenance" ? "Room maintenance update" : row.status === "unavailable" ? "Room unavailable" : "Room availability updated";
        add({ id: `room:${row.room_id}:${notificationTimestamp(row.updated_at)}`, title, message: `${row.room_name} at ${row.resort_name} is ${row.status}.${row.note ? ` ${row.note}` : ""}`, type, priority: row.status === "unavailable" ? "High" : "Medium", createdAt: row.updated_at, link: "rooms.html", action: "View Rooms", info: [["Unit", row.room_name], ["Resort", row.resort_name], ["Status", row.status], ["Note", row.note || "No note provided"]] });
    }
    for (const row of reviews) {
        add({ id: `review:${row.review_id}`, title: "Guest review received", message: `${row.guest_name} left a ${Number(row.rating)}-star review for ${row.resort_name}.`, type: "Review", priority: "Low", createdAt: row.created_at, link: "guests.html", action: "View Guest Records", info: [["Guest Name", row.guest_name], ["Resort", row.resort_name], ["Category", row.category], ["Rating", `${Number(row.rating)} / 5 stars`], ["Review", row.review_text]] });
    }
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const limited = notifications.slice(0, 150);
    const ids = limited.map(item => item.id);
    const [readRows] = ids.length
        ? await db.execute(`SELECT notification_key FROM staff_notification_reads WHERE user_id = ? AND notification_key IN (${ids.map(() => "?").join(",")})`, [user.userId, ...ids])
        : [[]];
    const read = new Set(readRows.map(row => row.notification_key));
    return limited.map(item => ({ ...item, isRead: read.has(item.id) }));
}

async function markStaffNotificationRead(user, notificationId, all = false) {
    await ensureStaffNotificationTable();
    const current = await getStaffNotifications(user);
    const selected = all ? current : current.filter(item => item.id === notificationId);
    if (!all && !selected.length) throw httpError("Notification not found.", 404);
    if (!selected.length) return { status: 200, data: { message: "There are no notifications to update." } };
    const values = selected.map(item => [user.userId, item.id]);
    const placeholders = values.map(() => "(?, ?)").join(",");
    await db.execute(
        `INSERT INTO staff_notification_reads (user_id, notification_key) VALUES ${placeholders}
         ON DUPLICATE KEY UPDATE read_at = CURRENT_TIMESTAMP`, values.flat()
    );
    return { status: 200, data: { message: all ? "All notifications marked as read." : "Notification marked as read." } };
}

async function recordStaffReservationPayment(user, body) {
    if (body.walkinId !== undefined && body.walkinId !== null && body.walkinId !== "") {
        return recordStaffWalkinPayment(user, body);
    }
    const reservationId = Number(body.reservationId);
    const amount = Math.round(Number(body.amount) * 100) / 100;
    const paymentMethod = String(body.paymentMethod || "").trim().toLowerCase();
    const referenceNumber = String(body.referenceNumber || "").trim() || null;
    if (!Number.isSafeInteger(reservationId) || reservationId <= 0 || !Number.isFinite(amount) || amount <= 0) {
        throw httpError("Choose a reservation and enter a payment amount greater than zero.");
    }
    if (!["cash", "gcash", "maya", "bank_transfer", "card"].includes(paymentMethod)) {
        throw httpError("Choose a supported payment method.");
    }
    if (referenceNumber && referenceNumber.length > 100) throw httpError("Payment reference is too long.");

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            `SELECT reservation_id, total_amount, amount_paid, balance_due, status
             FROM reservations WHERE reservation_id = ? LIMIT 1 FOR UPDATE`,
            [reservationId]
        );
        const reservation = rows[0];
        if (!reservation) throw httpError("Reservation not found.", 404);
        if (["cancelled", "expired"].includes(reservation.status)) {
            throw httpError("Payments cannot be added to a cancelled or expired reservation.", 409);
        }
        const [pendingRows] = await connection.execute(
            "SELECT payment_id FROM payments WHERE reservation_id = ? AND status = 'pending' LIMIT 1 FOR UPDATE",
            [reservationId]
        );
        if (pendingRows.length) throw httpError("This reservation already has a payment awaiting verification. Review it before recording another payment.", 409);
        const balance = Number(reservation.balance_due);
        if (amount > balance + 0.009) throw httpError("Payment amount cannot exceed the reservation balance.", 400);

        const paymentType = amount + 0.009 >= balance ? "full" : "deposit";
        const [inserted] = await connection.execute(
            `INSERT INTO payments
                (reservation_id, payment_method, payment_type, reference_number, amount, status, verified_at)
             VALUES (?, ?, ?, ?, ?, 'verified', NOW())`,
            [reservationId, paymentMethod, paymentType, referenceNumber, amount]
        );
        const amountPaid = Math.round((Number(reservation.amount_paid) + amount) * 100) / 100;
        const balanceDue = Math.max(0, Math.round((Number(reservation.total_amount) - amountPaid) * 100) / 100);
        const nextStatus = ["checked_in", "completed"].includes(reservation.status) ? reservation.status : "confirmed";
        await connection.execute(
            `UPDATE reservations
             SET amount_paid = ?, balance_due = ?, status = ?, hold_expires_at = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE reservation_id = ?`,
            [amountPaid, balanceDue, nextStatus, reservationId]
        );
        await connection.commit();
        return {
            status: 201,
            data: { message: "Payment recorded and verified.", paymentId: Number(inserted.insertId), amountPaid, balanceDue, status: nextStatus }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function recordStaffWalkinPayment(user, body) {
    await ensureWalkinTable();
    const walkinId = Number(body.walkinId);
    const amount = Math.round(Number(body.amount) * 100) / 100;
    const paymentMethod = String(body.paymentMethod || "").trim().toLowerCase();
    const referenceNumber = String(body.referenceNumber || "").trim() || null;
    if (!Number.isSafeInteger(walkinId) || walkinId <= 0 || !Number.isFinite(amount) || amount <= 0) {
        throw httpError("Choose a walk-in booking and enter an amount greater than zero.");
    }
    if (!["cash", "gcash", "maya", "bank_transfer", "card"].includes(paymentMethod)) {
        throw httpError("Choose a supported payment method.");
    }
    if (referenceNumber && referenceNumber.length > 100) throw httpError("Payment reference is too long.");

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            "SELECT walkin_id, amount, status FROM staff_walkin_guests WHERE walkin_id = ? LIMIT 1 FOR UPDATE",
            [walkinId]
        );
        const walkin = rows[0];
        if (!walkin) throw httpError("Walk-in booking not found.", 404);
        const [[paidRow]] = await connection.execute(
            `SELECT COALESCE(SUM(amount), 0) AS amount FROM staff_walkin_payments
             WHERE walkin_id = ? AND status = 'verified'`,
            [walkinId]
        );
        const currentPaid = Number(paidRow.amount || 0);
        const balance = Math.max(0, Number(walkin.amount) - currentPaid);
        if (amount > balance + 0.009) throw httpError("Payment amount cannot exceed this walk-in booking balance.", 400);
        const paymentReference = `WALKIN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const [inserted] = await connection.execute(
            `INSERT INTO staff_walkin_payments
                (walkin_id, payment_reference, amount, payment_method, reference_number,
                 status, created_by, verified_at)
             VALUES (?, ?, ?, ?, ?, 'verified', ?, NOW())`,
            [walkinId, paymentReference, amount, paymentMethod, referenceNumber, user.userId]
        );
        if (walkin.status === "pending_payment" || walkin.status === "pending") {
            await connection.execute(
                "UPDATE staff_walkin_guests SET status = 'checked_in', payment_method = ?, updated_at = CURRENT_TIMESTAMP WHERE walkin_id = ?",
                [paymentMethod, walkinId]
            );
        }
        await connection.commit();
        const amountPaid = Math.round((currentPaid + amount) * 100) / 100;
        return {
            status: 201,
            data: {
                message: "Walk-in payment recorded.", paymentId: Number(inserted.insertId),
                amountPaid, balanceDue: Math.max(0, Math.round((Number(walkin.amount) - amountPaid) * 100) / 100)
            }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function createStaffWalkin(user, body) {
    await ensureWalkinTable();
    await ensureRoomInventoryTable();
    const guestName = String(body.guestName || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim() || null;
    const resortCode = String(body.resortCode || "").trim();
    const roomTypeId = Number(body.roomTypeId);
    const roomId = Number(body.roomId);
    const checkIn = String(body.checkIn || "").trim();
    const checkOut = String(body.checkOut || "").trim();
    const adults = Number(body.adults || 1);
    const children = Number(body.children || 0);
    const amountPaid = Number(body.amountPaid || 0);
    const paymentMethod = String(body.paymentMethod || "pending").trim().toLowerCase();
    const referenceNumber = String(body.referenceNumber || "").trim() || null;
    const stay = validateStayDates(checkIn, checkOut);
    if (guestName.length < 2 || guestName.length > 150 || !phone || phone.length > 25 ||
        (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
        !["wavefront", "villa_cruz"].includes(resortCode) ||
        !Number.isSafeInteger(roomTypeId) || roomTypeId <= 0 || !Number.isSafeInteger(roomId) || roomId <= 0 ||
        !Number.isInteger(adults) || adults < 1 || !Number.isInteger(children) || children < 0 ||
        adults + children > 20 || !Number.isFinite(amountPaid) || amountPaid < 0 ||
        !["cash", "gcash", "maya", "bank_transfer", "card", "pending"].includes(paymentMethod) ||
        (amountPaid > 0 && paymentMethod === "pending")) {
        throw httpError("Complete the walk-in guest fields correctly.");
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rooms] = await connection.execute(
            `SELECT room.room_id, type.room_type_id, type.room_name, type.max_guests,
                    type.price_per_night, type.rate_unit,
                    resort.entrance_fee_per_guest, resort.entrance_fee_child
             FROM rooms room
             INNER JOIN room_types type ON type.room_type_id = room.room_type_id
             INNER JOIN resorts resort ON resort.resort_id = type.resort_id
             WHERE room.room_id = ? AND type.room_type_id = ? AND resort.resort_code = ?
               AND room.is_active = TRUE AND type.is_active = TRUE AND resort.is_active = TRUE
               AND NOT EXISTS (SELECT 1 FROM staff_room_inventory inventory WHERE inventory.room_id = room.room_id AND inventory.status <> 'available')
             LIMIT 1 FOR UPDATE`,
            [roomId, roomTypeId, resortCode]
        );
        const room = rooms[0];
        if (!room) throw httpError("Choose an available room or cottage.", 409);
        if (room.price_per_night === null) throw httpError("The resort has not set a rate for this room yet.", 409);
        if (room.max_guests !== null && adults + children > Number(room.max_guests)) {
            throw httpError(`This room allows up to ${room.max_guests} guests.`, 400);
        }
        const [reservationConflicts] = await connection.execute(
            `SELECT reservation_id FROM reservations
             WHERE room_id = ? AND check_in < ? AND check_out > ?
               AND status IN ('pending_payment','pending_verification','confirmed','checked_in')
             LIMIT 1 FOR UPDATE`,
            [roomId, stay.checkOut, stay.checkIn]
        );
        const [walkinConflicts] = await connection.execute(
            `SELECT walkin_id FROM staff_walkin_guests
             WHERE room_id = ? AND check_in < ? AND check_out > ?
               AND status IN ('checked_in','pending_payment','pending')
             LIMIT 1 FOR UPDATE`,
            [roomId, stay.checkOut, stay.checkIn]
        );
        if (reservationConflicts.length || walkinConflicts.length) {
            throw httpError("That room or cottage was just booked for those dates. Refresh availability and choose another.", 409);
        }

        const nightlyRate = Number(room.price_per_night);
        const entranceFee = Number(room.entrance_fee_per_guest || 0) * adults +
            Number(room.entrance_fee_child ?? room.entrance_fee_per_guest ?? 0) * children;
        const totalAmount = Math.round((nightlyRate * stay.nights + entranceFee) * 100) / 100;
        const roundedPaid = Math.round(amountPaid * 100) / 100;
        if (roundedPaid > totalAmount) throw httpError("Amount collected cannot be greater than the walk-in total.");
        const [[dateRow]] = await connection.query("SELECT CURRENT_DATE AS today");
        const status = roundedPaid > 0
            ? (stay.checkIn <= String(dateRow.today).slice(0, 10) ? "checked_in" : "pending")
            : "pending_payment";
        const [result] = await connection.execute(
            `INSERT INTO staff_walkin_guests
                (guest_name, phone, email, resort_code, room_name, room_type_id, room_id,
                 check_in, check_out, adults, children, amount, payment_method, status, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [guestName, phone, email, resortCode, room.room_name, roomTypeId, roomId,
                stay.checkIn, stay.checkOut, adults, children, totalAmount,
                roundedPaid > 0 ? paymentMethod : "pending", status, user.userId]
        );
        const walkinId = Number(result.insertId);
        if (roundedPaid > 0) {
            const paymentReference = `WALKIN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
            await connection.execute(
                `INSERT INTO staff_walkin_payments
                    (walkin_id, payment_reference, amount, payment_method, reference_number,
                     status, created_by, verified_at)
                 VALUES (?, ?, ?, ?, ?, 'verified', ?, NOW())`,
                [walkinId, paymentReference, roundedPaid, paymentMethod, referenceNumber, user.userId]
            );
        }
        await connection.commit();
        return {
            status: 201,
            data: {
                message: "Walk-in booking saved.",
                walkinId,
                roomName: room.room_name,
                totalAmount,
                amountPaid: roundedPaid,
                balanceDue: Math.max(0, Math.round((totalAmount - roundedPaid) * 100) / 100),
                status
            }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function createAdminWalkinBatch(user, body) {
    await Promise.all([ensureWalkinTable(), ensureRoomInventoryTable()]);
    const guestName = String(body.guestName || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim() || null;
    const checkIn = String(body.checkIn || "").trim();
    const checkOut = String(body.checkOut || "").trim();
    const adults = Number(body.adults || 1);
    const children = Number(body.children || 0);
    const amountPaid = Math.round(Number(body.amountPaid || 0) * 100) / 100;
    const discount = Math.round(Number(body.discount || 0) * 100) / 100;
    const method = String(body.paymentMethod || "pending").trim().toLowerCase();
    const units = Array.isArray(body.units) ? body.units : [];
    const stay = validateStayDates(checkIn, checkOut);
    if (guestName.length < 2 || guestName.length > 150 || !phone || phone.length > 25 ||
        (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
        !Number.isInteger(adults) || adults < 1 || !Number.isInteger(children) || children < 0 || adults + children > 20 ||
        !Number.isFinite(amountPaid) || amountPaid < 0 || !Number.isFinite(discount) || discount < 0 || !["cash", "gcash", "maya", "bank_transfer", "card", "pending"].includes(method) ||
        (amountPaid > 0 && method === "pending") || !units.length || units.length > 20) {
        throw httpError("Complete the guest, stay, payment, and room details correctly.");
    }
    const roomIds = units.map(unit => Number(unit.roomId));
    if (roomIds.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(roomIds).size !== roomIds.length) throw httpError("Choose each physical unit only once.");
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const selected = [];
        for (const unit of units) {
            const [rows] = await connection.execute(
                `SELECT room.room_id, type.room_type_id, type.room_name, type.max_guests,
                        type.price_per_night, resort.resort_code,
                        resort.entrance_fee_per_guest, resort.entrance_fee_child
                 FROM rooms room JOIN room_types type ON type.room_type_id = room.room_type_id
                 JOIN resorts resort ON resort.resort_id = type.resort_id
                 WHERE room.room_id = ? AND type.room_type_id = ? AND room.is_active = TRUE
                   AND type.is_active = TRUE AND resort.is_active = TRUE LIMIT 1 FOR UPDATE`,
                [Number(unit.roomId), Number(unit.roomTypeId)]
            );
            const room = rows[0];
            if (!room) throw httpError("A selected room or cottage is no longer active.", 409);
            if (room.max_guests !== null && adults + children > Number(room.max_guests)) throw httpError(`${room.room_name} allows up to ${room.max_guests} guests.`, 400);
            if (room.price_per_night === null) throw httpError(`${room.room_name} does not have a rate set.`, 409);
            const [inventory] = await connection.execute("SELECT status FROM staff_room_inventory WHERE room_id = ? LIMIT 1", [room.room_id]);
            if (inventory.length && inventory[0].status !== "available") throw httpError(`${room.room_name} is not available.`, 409);
            const [booking] = await connection.execute(
                `SELECT reservation_id AS id FROM reservations WHERE room_id = ? AND check_in < ? AND check_out > ?
                 AND status IN ('pending_payment','pending_verification','confirmed','checked_in') LIMIT 1 FOR UPDATE`, [room.room_id, stay.checkOut, stay.checkIn]
            );
            const [walkin] = await connection.execute(
                `SELECT walkin_id AS id FROM staff_walkin_guests WHERE room_id = ? AND check_in < ? AND check_out > ?
                 AND status IN ('checked_in','pending_payment','pending') LIMIT 1 FOR UPDATE`, [room.room_id, stay.checkOut, stay.checkIn]
            );
            if (booking.length || walkin.length) throw httpError(`${room.room_name} is already booked for those dates.`, 409);
            const entrance = Number(room.entrance_fee_per_guest || 0) * adults + Number(room.entrance_fee_child ?? room.entrance_fee_per_guest ?? 0) * children;
            const total = Math.round((Number(room.price_per_night) * stay.nights + entrance) * 100) / 100;
            selected.push({ ...room, grossTotal: total });
        }
        const subtotal = selected.reduce((sum, unit) => sum + unit.grossTotal, 0);
        if (discount > subtotal) throw httpError("The discount cannot be greater than the subtotal.");
        const tax = Math.round((subtotal - discount) * 0.12 * 100) / 100;
        const totalAmount = Math.round((subtotal - discount + tax) * 100) / 100;
        let allocatedTotal = 0;
        for (let index = 0; index < selected.length; index++) {
            const unit = selected[index];
            const ratio = unit.grossTotal / subtotal;
            unit.unitTotal = index === selected.length - 1
                ? Math.round((totalAmount - allocatedTotal) * 100) / 100
                : Math.round((unit.grossTotal - discount * ratio + tax * ratio) * 100) / 100;
            allocatedTotal += unit.unitTotal;
        }
        if (amountPaid > totalAmount) throw httpError("Amount received cannot be greater than the reservation total.");
        const [[dateRow]] = await connection.query("SELECT CURRENT_DATE AS today");
        const isCheckInTodayOrPast = stay.checkIn <= String(dateRow.today).slice(0, 10);
        let remainingPaid = amountPaid;
        const created = [];
        for (const room of selected) {
            const unitPaid = Math.min(room.unitTotal, Math.round((amountPaid * room.unitTotal / totalAmount) * 100) / 100, remainingPaid);
            remainingPaid = Math.max(0, Math.round((remainingPaid - unitPaid) * 100) / 100);
            const [result] = await connection.execute(
                `INSERT INTO staff_walkin_guests
                    (guest_name, phone, email, resort_code, room_name, room_type_id, room_id,
                     check_in, check_out, adults, children, amount, payment_method, status, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [guestName, phone, email, room.resort_code, room.room_name, room.room_type_id, room.room_id,
                    stay.checkIn, stay.checkOut, adults, children, room.unitTotal, unitPaid > 0 ? method : "pending",
                    unitPaid > 0 ? (isCheckInTodayOrPast ? "checked_in" : "pending") : "pending_payment", user.userId]
            );
            const walkinId = Number(result.insertId);
            if (unitPaid > 0) {
                const reference = String(body.referenceNumber || "").trim() || `ADMIN-${Date.now()}-${walkinId}`;
                const paymentReference = `WALKIN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
                await connection.execute(
                    `INSERT INTO staff_walkin_payments (walkin_id, payment_reference, amount, payment_method, reference_number, status, created_by, verified_at)
                     VALUES (?, ?, ?, ?, ?, 'verified', ?, NOW())`,
                    [walkinId, paymentReference, unitPaid, method, reference, user.userId]
                );
            }
            created.push({ walkinId, roomName: room.room_name, resortCode: room.resort_code, total: room.unitTotal, paid: unitPaid });
        }
        await connection.commit();
        return { status: 201, data: { message: `${created.length} walk-in reservation${created.length === 1 ? "" : "s"} saved.`, subtotal, discount, tax, totalAmount, amountPaid, balanceDue: Math.max(0, totalAmount - amountPaid), units: created } };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
}

async function updateStaffWalkin(walkinId, body) {
    await ensureWalkinTable();
    const allowed = new Set(["checked_in", "pending_payment", "pending", "checked_out"]);
    const status = String(body.status || "").trim();
    if (!allowed.has(status)) throw httpError("Select a valid walk-in status.");
    const [result] = await db.execute(
        "UPDATE staff_walkin_guests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE walkin_id = ?",
        [status, walkinId]
    );
    if (result.affectedRows === 0) throw httpError("Walk-in guest not found.", 404);
    return { status: 200, data: { message: "Walk-in status updated.", walkinId, status } };
}

async function deleteStaffWalkin(walkinId) {
    await ensureWalkinTable();
    const [result] = await db.execute("DELETE FROM staff_walkin_guests WHERE walkin_id = ?", [walkinId]);
    if (result.affectedRows === 0) throw httpError("Walk-in guest not found.", 404);
    return { status: 200, data: { message: "Walk-in guest removed." } };
}

async function getStaffDashboardOverview() {
    await Promise.all([ensureWalkinTable(), ensureRoomInventoryTable(), ensurePublicContentTable()]);
    const [todayOnlineRows] = await db.execute(
        `SELECT COUNT(*) AS count FROM reservations WHERE DATE(created_at) = CURRENT_DATE()
         AND status NOT IN ('cancelled','expired')`
    );
    const [todayWalkinRows] = await db.execute(
        "SELECT COUNT(*) AS count FROM staff_walkin_guests WHERE DATE(created_at) = CURRENT_DATE()"
    );
    const [checkedInRows] = await db.execute(
        `SELECT COALESCE(SUM(guest_count),0) AS count FROM (
            SELECT adults + children AS guest_count FROM reservations WHERE status = 'checked_in'
            UNION ALL
            SELECT adults + children AS guest_count FROM staff_walkin_guests WHERE status = 'checked_in'
         ) current_guests`
    );
    const [roomRows] = await db.execute(
        `SELECT COUNT(*) AS total, COUNT(DISTINCT occupied.room_id) AS occupied FROM rooms room
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id AND resort.is_active = TRUE
         LEFT JOIN (
             SELECT room_id FROM reservations WHERE status = 'checked_in'
             UNION SELECT room_id FROM staff_walkin_guests WHERE status = 'checked_in' AND room_id IS NOT NULL
         ) occupied ON occupied.room_id = room.room_id
         WHERE room.is_active = TRUE AND room_type.is_active = TRUE`
    );
    const [pendingPaymentRows] = await db.execute(
        `SELECT (
            SELECT COUNT(*) FROM payments payment
            INNER JOIN reservations reservation ON reservation.reservation_id = payment.reservation_id
            WHERE payment.status = 'pending' AND reservation.status = 'pending_verification'
         ) + (
            SELECT COUNT(*) FROM staff_walkin_payments WHERE status = 'pending'
         ) AS count`
    );
    const [todayRevenueRows] = await db.execute(
        `SELECT COALESCE(SUM(amount),0) AS amount FROM (
            SELECT payment.amount FROM payments payment
            WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) = CURRENT_DATE()
            UNION ALL
            SELECT payment.amount FROM staff_walkin_payments payment
            WHERE payment.status = 'verified' AND DATE(COALESCE(payment.verified_at,payment.submitted_at)) = CURRENT_DATE()
         ) verified_today`
    );
    const [weeklyReservations] = await db.execute(
        `SELECT booking_date, resort_code, SUM(count) AS count FROM (
            SELECT DATE(reservation.created_at) AS booking_date, resort.resort_code, COUNT(*) AS count
            FROM reservations reservation
            INNER JOIN rooms room ON room.room_id = reservation.room_id
            INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
            INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
            WHERE DATE(reservation.created_at) >= DATE_SUB(CURRENT_DATE(), INTERVAL 13 DAY)
              AND reservation.status NOT IN ('cancelled','expired')
            GROUP BY DATE(reservation.created_at), resort.resort_code
            UNION ALL
            SELECT DATE(walkin.created_at) AS booking_date, walkin.resort_code, COUNT(*) AS count
            FROM staff_walkin_guests walkin
            WHERE DATE(walkin.created_at) >= DATE_SUB(CURRENT_DATE(), INTERVAL 13 DAY)
            GROUP BY DATE(walkin.created_at), walkin.resort_code
         ) booking_activity GROUP BY booking_date, resort_code ORDER BY booking_date`
    );
    const [resorts] = await db.execute(
        "SELECT resort_code, resort_name, is_active FROM resorts WHERE resort_code IN ('wavefront','villa_cruz') ORDER BY resort_name"
    );
    const [recentReservations] = await db.execute(
        `SELECT reservation.reservation_id, reservation.reservation_code, customer.full_name,
                reservation.status, reservation.total_amount, reservation.amount_paid,
                reservation.balance_due, resort.resort_code, resort.resort_name,
                reservation.check_in, reservation.check_out, reservation.created_at
         FROM reservations reservation
         INNER JOIN users customer ON customer.user_id = reservation.user_id
         INNER JOIN rooms room ON room.room_id = reservation.room_id
         INNER JOIN room_types room_type ON room_type.room_type_id = room.room_type_id
         INNER JOIN resorts resort ON resort.resort_id = room_type.resort_id
         ORDER BY reservation.created_at DESC LIMIT 5`
    );
    const [upcomingEvents] = await db.execute(
        `SELECT content.content_id, content.name, content.category, content.description, content.image_path,
                content.start_date, content.end_date, content.start_time, content.end_time, content.status,
                resort.resort_code, resort.resort_name
         FROM resort_public_content content
         INNER JOIN resorts resort ON resort.resort_id = content.resort_id
         WHERE content.content_type = 'event' AND content.status IN ('planned','upcoming','ongoing')
           AND (content.end_date IS NULL OR content.end_date >= CURRENT_DATE())
         ORDER BY content.start_date IS NULL, content.start_date, content.start_time, content.name LIMIT 4`
    );
    return {
        status: 200,
        data: {
            counts: {
                todayReservations: Number(todayOnlineRows[0].count || 0) + Number(todayWalkinRows[0].count || 0),
                checkedInGuests: Number(checkedInRows[0].count || 0),
                rooms: Number(roomRows[0].total || 0),
                occupiedRooms: Number(roomRows[0].occupied || 0),
                pendingPayments: Number(pendingPaymentRows[0].count || 0),
                todayRevenue: Number(todayRevenueRows[0].amount || 0)
            },
            recentReservations,
            weeklyReservations: weeklyReservations.map(row => ({
                date: String(row.booking_date).slice(0, 10),
                resort_code: row.resort_code,
                count: Number(row.count)
            })),
            resorts: resorts.map(row => ({ resort_code: row.resort_code, resort_name: row.resort_name, is_active: Boolean(row.is_active) })),
            upcomingEvents: upcomingEvents.map(row => ({
                id: Number(row.content_id), name: row.name, category: row.category || "Event", description: row.description || "",
                image: row.image_path || "", startDate: row.start_date ? String(row.start_date).slice(0, 10) : "",
                endDate: row.end_date ? String(row.end_date).slice(0, 10) : "", startTime: row.start_time ? String(row.start_time).slice(0, 5) : "",
                endTime: row.end_time ? String(row.end_time).slice(0, 5) : "", status: row.status,
                resortCode: row.resort_code, resortName: row.resort_name
            }))
        }
    };
}

async function cancelMyReservation(user, reservationId) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            `SELECT reservation.reservation_id, reservation.status,
                    payment.payment_id, payment.payment_method, payment.reference_number,
                    payment.status AS payment_status
             FROM reservations reservation
             LEFT JOIN payments payment ON payment.payment_id = (
                 SELECT latest.payment_id FROM payments latest
                 WHERE latest.reservation_id = reservation.reservation_id
                 ORDER BY latest.submitted_at DESC, latest.payment_id DESC LIMIT 1
             )
             WHERE reservation.reservation_id = ? AND reservation.user_id = ?
             LIMIT 1 FOR UPDATE`,
            [reservationId, user.userId]
        );
        const record = rows[0];
        const canCancelUnverifiedPayment = record?.status === "pending_verification"
            && record.payment_status === "pending";
        const canCancelConfirmedReservation = record?.status === "confirmed";
        if (!record || (record.status !== "pending_payment" && !canCancelUnverifiedPayment && !canCancelConfirmedReservation)) {
            throw httpError("This reservation can no longer be cancelled online.", 409);
        }
        if (record.status === "pending_payment" && record.payment_method === "gcash"
            && String(record.reference_number || "").startsWith("cs_")) {
            const expiration = await expireCheckoutSession(record.reference_number);
            if (!expiration.ok) {
                const current = await payMongoRequest("GET", "/v2/checkout_sessions/" + encodeURIComponent(record.reference_number));
                if (current.data?.data?.attributes?.status !== "expired") {
                    throw httpError("This GCash checkout is paid or still processing, so the reservation cannot be cancelled yet.", 409);
                }
            }
        }
        await connection.execute(
            `UPDATE reservations SET status = 'cancelled', hold_expires_at = NULL
             WHERE reservation_id = ? AND user_id = ? AND status = ?`,
            [reservationId, user.userId, record.status]
        );
        if (record.payment_status === "pending" && record.payment_method !== "bank_transfer") {
            await connection.execute(
                `UPDATE payments SET status = 'rejected' WHERE payment_id = ? AND status = 'pending'`,
                [record.payment_id]
            );
        }
        await connection.commit();
        return {
            status: 200,
            data: { message: "Reservation cancelled. Any payment already received is non-refundable and will not be returned." }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
async function decideReservationPayment(user, reservationId, body) {
    const decision = String(body.decision || "");
    if (!["verify", "reject"].includes(decision)) {
        throw httpError("Choose verify or reject.");
    }
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            `SELECT reservation.reservation_id, reservation.total_amount,
                    reservation.amount_due_at_booking, reservation.status,
                    payment.payment_id, payment.amount, payment.status AS payment_status
             FROM reservations reservation
             INNER JOIN payments payment ON payment.reservation_id = reservation.reservation_id
             WHERE reservation.reservation_id = ?
             ORDER BY payment.submitted_at DESC, payment.payment_id DESC
             LIMIT 1 FOR UPDATE`,
            [reservationId]
        );
        const record = rows[0];
        if (!record || record.payment_status !== "pending" || record.status !== "pending_verification") {
            throw httpError("No payment awaiting verification was found.", 404);
        }

        if (decision === "verify") {
            const paid = Number(record.amount);
            const total = Number(record.total_amount);
            const [[paidRows]] = await connection.execute(
                `SELECT COALESCE(SUM(amount), 0) AS amount
                 FROM payments WHERE reservation_id = ? AND status = 'verified' AND payment_id <> ?`,
                [reservationId, record.payment_id]
            );
            const amountPaid = Math.round((Number(paidRows.amount || 0) + paid) * 100) / 100;
            await connection.execute(
                `UPDATE payments SET status = 'verified', verified_at = NOW() WHERE payment_id = ?`,
                [record.payment_id]
            );
            await connection.execute(
                `UPDATE reservations
                 SET status = 'confirmed', amount_paid = ?, balance_due = ?
                 WHERE reservation_id = ?`,
                [amountPaid, Math.max(0, Math.round((total - amountPaid) * 100) / 100), reservationId]
            );
        } else {
            await connection.execute(
                `UPDATE payments SET status = 'rejected', verified_at = NOW() WHERE payment_id = ?`,
                [record.payment_id]
            );
            await connection.execute(
                `UPDATE reservations
                 SET status = 'pending_payment',
                     hold_expires_at = DATE_ADD(NOW(), INTERVAL 30 MINUTE)
                 WHERE reservation_id = ?`,
                [reservationId]
            );
        }

        await connection.commit();
        return {
            status: 200,
            data: { message: decision === "verify" ? "Payment verified; reservation confirmed." : "Payment rejected; reservation awaits new payment." }
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function ensureCustomerTables() {
    if (!customerTablesReady) {
        customerTablesReady = Promise.all([
            db.query(
                `CREATE TABLE IF NOT EXISTS customer_profiles (
                    user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
                    date_of_birth DATE NULL,
                    gender VARCHAR(40) NULL,
                    address VARCHAR(255) NULL,
                    language VARCHAR(20) NOT NULL DEFAULT 'English',
                    notification_preferences JSON NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    CONSTRAINT fk_customer_profiles_user FOREIGN KEY (user_id)
                        REFERENCES users(user_id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
            ),
            db.query(
                `CREATE TABLE IF NOT EXISTS customer_favorites (
                    user_id BIGINT UNSIGNED NOT NULL,
                    room_type_id INT UNSIGNED NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (user_id, room_type_id),
                    CONSTRAINT fk_customer_favorites_user FOREIGN KEY (user_id)
                        REFERENCES users(user_id) ON DELETE CASCADE,
                    CONSTRAINT fk_customer_favorites_room_type FOREIGN KEY (room_type_id)
                        REFERENCES room_types(room_type_id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
            )
        ]).catch(error => {
            customerTablesReady = null;
            throw error;
        });
    }
    await customerTablesReady;
}

function parseJsonColumn(value, fallback = {}) {
    if (!value) return fallback;
    if (typeof value === "object") return value;
    try { return JSON.parse(value); } catch { return fallback; }
}

async function getCustomerProfile(user) {
    await ensureCustomerTables();
    const [rows] = await db.execute(
        `SELECT customer.user_id, customer.full_name, customer.email, customer.phone_number,
                customer.created_at, profile.date_of_birth, profile.gender, profile.address,
                profile.language, profile.notification_preferences
         FROM users customer
         LEFT JOIN customer_profiles profile ON profile.user_id = customer.user_id
         WHERE customer.user_id = ? AND customer.role = 'customer' AND customer.account_status = 'active'
         LIMIT 1`,
        [user.userId]
    );
    if (!rows.length) throw httpError("Active customer account not found.", 404);
    const row = rows[0];
    return {
        profile: {
            userId: Number(row.user_id), fullName: row.full_name, email: row.email,
            phone: row.phone_number || "", memberSince: row.created_at,
            dateOfBirth: row.date_of_birth
                ? (row.date_of_birth instanceof Date ? row.date_of_birth.toISOString().slice(0, 10) : String(row.date_of_birth).slice(0, 10))
                : "",
            gender: row.gender || "prefer_not_to_say", address: row.address || "",
            language: row.language || "English",
            notifications: parseJsonColumn(row.notification_preferences, {
                reservationConfirmations: true, promotions: false, eventUpdates: true, announcements: true
            })
        }
    };
}

async function updateCustomerProfile(user, body) {
    await ensureCustomerTables();
    body = body && typeof body === "object" ? body : {};
    const fullName = String(body.fullName || "").trim().replace(/\s+/g, " ");
    const phone = String(body.phone || "").trim() || null;
    const dateOfBirth = String(body.dateOfBirth || "").trim() || null;
    const gender = String(body.gender || "prefer_not_to_say").trim().toLowerCase();
    const address = String(body.address || "").trim() || null;
    const language = String(body.language || "English").trim();
    const allowedGenders = new Set(["male", "female", "nonbinary", "prefer_not_to_say"]);
    if (fullName.length < 2 || fullName.length > 150) throw httpError("Enter a name between 2 and 150 characters.");
    if (phone && phone.length > 25) throw httpError("Phone number must be 25 characters or fewer.");
    if (address && address.length > 255) throw httpError("Address must be 255 characters or fewer.");
    if (!allowedGenders.has(gender)) throw httpError("Choose a valid gender preference.");
    if (!["English", "Filipino"].includes(language)) throw httpError("Choose English or Filipino.");
    if (dateOfBirth) {
        const date = new Date(`${dateOfBirth}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(date.valueOf()) ||
            date.toISOString().slice(0, 10) !== dateOfBirth || dateOfBirth > new Date().toISOString().slice(0, 10)) {
            throw httpError("Enter a valid date of birth that is not in the future.");
        }
    }
    const inputNotifications = body.notifications && typeof body.notifications === "object" ? body.notifications : {};
    const notifications = {
        reservationConfirmations: inputNotifications.reservationConfirmations === true,
        promotions: inputNotifications.promotions === true,
        eventUpdates: inputNotifications.eventUpdates === true,
        announcements: inputNotifications.announcements === true
    };
    await db.execute("UPDATE users SET full_name = ?, phone_number = ? WHERE user_id = ? AND role = 'customer'", [fullName, phone, user.userId]);
    await db.execute(
        `INSERT INTO customer_profiles
            (user_id, date_of_birth, gender, address, language, notification_preferences)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE date_of_birth = VALUES(date_of_birth), gender = VALUES(gender),
            address = VALUES(address), language = VALUES(language), notification_preferences = VALUES(notification_preferences)`,
        [user.userId, dateOfBirth, gender, address, language, JSON.stringify(notifications)]
    );
    return { status: 200, data: { message: "Profile saved.", ...(await getCustomerProfile(user)) } };
}

async function changeCustomerPassword(user, body) {
    body = body && typeof body === "object" ? body : {};
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (!newPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        throw httpError("New password must have at least 8 characters, including letters and numbers.");
    }
    if (newPassword === currentPassword) throw httpError("Choose a new password different from the current one.");
    const [rows] = await db.execute("SELECT password_hash FROM users WHERE user_id = ? AND role = 'customer' AND account_status = 'active' LIMIT 1", [user.userId]);
    if (!rows.length || !await bcrypt.compare(currentPassword, rows[0].password_hash)) {
        throw httpError("Current password is incorrect.", 401);
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db.execute("UPDATE users SET password_hash = ? WHERE user_id = ?", [passwordHash, user.userId]);
    return { status: 200, data: { message: "Password updated." } };
}

async function getCustomerFavorites(user) {
    await ensureCustomerTables();
    const [rows] = await db.execute(
        `SELECT type.room_type_id, type.room_name, type.description, type.max_guests,
                type.price_per_night, type.rate_unit, type.image_path
         FROM customer_favorites favorite
         INNER JOIN room_types type ON type.room_type_id = favorite.room_type_id AND type.is_active = TRUE
         INNER JOIN resorts resort ON resort.resort_id = type.resort_id AND resort.resort_code = 'villa_cruz'
         WHERE favorite.user_id = ? ORDER BY favorite.created_at DESC`,
        [user.userId]
    );
    return { favorites: rows.map(row => ({ ...row, room_type_id: Number(row.room_type_id), max_guests: row.max_guests === null ? null : Number(row.max_guests), price_per_night: Number(row.price_per_night) })) };
}

async function addCustomerFavorite(user, body) {
    await ensureCustomerTables();
    const roomTypeId = Number(body?.roomTypeId);
    if (!Number.isSafeInteger(roomTypeId) || roomTypeId <= 0) throw httpError("Choose a valid room or rental.");
    const [rows] = await db.execute(
        `SELECT type.room_type_id FROM room_types type
         INNER JOIN resorts resort ON resort.resort_id = type.resort_id
         WHERE type.room_type_id = ? AND type.is_active = TRUE AND resort.resort_code = 'villa_cruz' AND resort.is_active = TRUE
         LIMIT 1`,
        [roomTypeId]
    );
    if (!rows.length) throw httpError("That Villa Cruz option was not found.", 404);
    await db.execute("INSERT IGNORE INTO customer_favorites (user_id, room_type_id) VALUES (?, ?)", [user.userId, roomTypeId]);
    return { status: 201, data: { message: "Saved to your favorites.", ...(await getCustomerFavorites(user)) } };
}

async function removeCustomerFavorite(user, roomTypeId) {
    await ensureCustomerTables();
    await db.execute("DELETE FROM customer_favorites WHERE user_id = ? AND room_type_id = ?", [user.userId, roomTypeId]);
    return { status: 200, data: { message: "Removed from your favorites.", ...(await getCustomerFavorites(user)) } };
}

async function getVillaCruzDashboard(user) {
    const { reservations } = (await getMyReservations(user)).data;
    const rows = reservations.filter(row => row.resort_code === "villa_cruz");
    const today = new Date().toISOString().slice(0, 10);
    const terminal = new Set(["cancelled", "expired", "completed"]);
    const upcoming = rows.filter(row => !terminal.has(row.status) && String(row.check_out).slice(0, 10) >= today)
        .sort((a, b) => String(a.check_in).localeCompare(String(b.check_in)));
    const pastCount = rows.filter(row => terminal.has(row.status) || String(row.check_out).slice(0, 10) < today).length;
    await ensureCustomerTables();
    const [favoriteCounts] = await db.execute(
        `SELECT COUNT(*) AS total
         FROM customer_favorites favorite
         INNER JOIN room_types type ON type.room_type_id = favorite.room_type_id AND type.is_active = TRUE
         INNER JOIN resorts resort ON resort.resort_id = type.resort_id AND resort.resort_code = 'villa_cruz' AND resort.is_active = TRUE
         WHERE favorite.user_id = ?`,
        [user.userId]
    );
    return {
        totalBookings: rows.length,
        upcomingCount: upcoming.length,
        pastCount,
        savedCount: Number(favoriteCounts[0]?.total || 0),
        nextReservation: upcoming[0] || null,
        recentReservations: rows.slice(0, 4)
    };
}

async function ensureReviewTable() {
    if (!reviewTableReady) {
        reviewTableReady = db.query(
            `CREATE TABLE IF NOT EXISTS resort_reviews (
                review_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                resort_id INT UNSIGNED NOT NULL,
                user_id BIGINT UNSIGNED NOT NULL,
                rating TINYINT UNSIGNED NOT NULL,
                category ENUM('beach', 'rooms', 'activities', 'staff', 'events') NOT NULL,
                review_text VARCHAR(2000) NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_resort_reviews_resort FOREIGN KEY (resort_id)
                    REFERENCES resorts(resort_id),
                CONSTRAINT fk_resort_reviews_user FOREIGN KEY (user_id)
                    REFERENCES users(user_id),
                CONSTRAINT chk_resort_review_rating CHECK (rating BETWEEN 1 AND 5),
                INDEX idx_resort_reviews_feed (resort_id, created_at),
                INDEX idx_resort_reviews_category (resort_id, category, rating)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
        ).catch(error => {
            reviewTableReady = null;
            throw error;
        });
    }
    return reviewTableReady;
}

function publicReviewName(fullName) {
    const parts = String(fullName || "Guest").trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return parts[0] || "Guest";
    return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

async function getResortReviews(resortCode, url) {
    await ensureReviewTable();
    const [resorts] = await db.execute(
        "SELECT resort_id FROM resorts WHERE resort_code = ? AND is_active = TRUE LIMIT 1",
        [resortCode]
    );
    if (!resorts.length) throw httpError("Resort was not found.", 404);

    const resortId = Number(resorts[0].resort_id);
    const [summaryRows] = await db.execute(
        `SELECT COUNT(*) AS total_reviews, AVG(rating) AS average_rating
         FROM resort_reviews WHERE resort_id = ?`,
        [resortId]
    );
    const [ratingRows] = await db.execute(
        `SELECT rating, COUNT(*) AS review_count
         FROM resort_reviews WHERE resort_id = ? GROUP BY rating`,
        [resortId]
    );
    const totalReviews = Number(summaryRows[0]?.total_reviews || 0);
    const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of ratingRows) ratingCounts[Number(row.rating)] = Number(row.review_count);

    const rating = url.searchParams.get("rating") || "all";
    const category = url.searchParams.get("category") || "all";
    const search = String(url.searchParams.get("search") || "").trim().slice(0, 100);
    const sort = url.searchParams.get("sort") === "oldest" ? "oldest" : "latest";
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
    const offset = Math.min(100_000, Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0));
    if (rating !== "all" && !/^[1-5]$/.test(rating)) throw httpError("Choose a valid rating filter.");
    if (category !== "all" && !reviewCategories.has(category)) throw httpError("Choose a valid review category.");

    const conditions = ["review.resort_id = ?"];
    const values = [resortId];
    if (rating !== "all") {
        conditions.push("review.rating = ?");
        values.push(Number(rating));
    }
    if (category !== "all") {
        conditions.push("review.category = ?");
        values.push(category);
    }
    if (search) {
        conditions.push("(customer.full_name LIKE ? OR review.review_text LIKE ?)");
        values.push(`%${search}%`, `%${search}%`);
    }
    const where = conditions.join(" AND ");
    const [countRows] = await db.execute(
        `SELECT COUNT(*) AS total FROM resort_reviews review
         INNER JOIN users customer ON customer.user_id = review.user_id
         WHERE ${where}`,
        values
    );
    const [rows] = await db.execute(
        `SELECT review.review_id, review.rating, review.category, review.review_text,
                DATE_FORMAT(review.created_at, '%Y-%m-%d') AS created_date,
                customer.full_name
         FROM resort_reviews review
         INNER JOIN users customer ON customer.user_id = review.user_id
         WHERE ${where}
         ORDER BY review.created_at ${sort === "oldest" ? "ASC" : "DESC"}, review.review_id ${sort === "oldest" ? "ASC" : "DESC"}
         LIMIT ? OFFSET ?`,
        [...values, limit, offset]
    );

    return {
        summary: {
            averageRating: Number(Number(summaryRows[0]?.average_rating || 0).toFixed(1)),
            totalReviews,
            ratings: Object.keys(ratingCounts).reverse().map(value => {
                const count = ratingCounts[value];
                return {
                    rating: Number(value),
                    count,
                    percentage: totalReviews ? Math.round(count * 100 / totalReviews) : 0
                };
            })
        },
        reviews: rows.map(row => ({
            id: Number(row.review_id),
            authorName: publicReviewName(row.full_name),
            rating: Number(row.rating),
            category: row.category,
            text: row.review_text,
            date: row.created_date
        })),
        page: {
            limit,
            offset,
            total: Number(countRows[0]?.total || 0),
            hasMore: offset + rows.length < Number(countRows[0]?.total || 0)
        }
    };
}

async function createResortReview(resortCode, user, body) {
    await ensureReviewTable();
    body = body && typeof body === "object" ? body : {};
    const rating = Number(body.rating);
    const category = String(body.category || "").trim().toLowerCase();
    const reviewText = String(body.text || "").trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError("Choose a rating from 1 to 5.");
    if (!reviewCategories.has(category)) throw httpError("Choose a review category.");
    if (reviewText.length < 10 || reviewText.length > 2000) {
        throw httpError("Your review must be between 10 and 2,000 characters.");
    }

    const [customers] = await db.execute(
        `SELECT user_id, full_name FROM users
         WHERE user_id = ? AND role = 'customer' AND email_verified = TRUE
           AND account_status = 'active' LIMIT 1`,
        [user.userId]
    );
    if (!customers.length) throw httpError("An active, verified customer account is required to post a review.", 403);

    const [resorts] = await db.execute(
        "SELECT resort_id FROM resorts WHERE resort_code = ? AND is_active = TRUE LIMIT 1",
        [resortCode]
    );
    if (!resorts.length) throw httpError("Resort was not found.", 404);

    const [result] = await db.execute(
        `INSERT INTO resort_reviews (resort_id, user_id, rating, category, review_text)
         VALUES (?, ?, ?, ?, ?)`,
        [resorts[0].resort_id, user.userId, rating, category, reviewText]
    );
    const [createdRows] = await db.execute(
        "SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS created_date FROM resort_reviews WHERE review_id = ?",
        [result.insertId]
    );
    return {
        status: 201,
        data: {
            message: "Your review was published.",
            review: {
                id: Number(result.insertId),
                authorName: publicReviewName(customers[0].full_name),
                rating,
                category,
                text: reviewText,
                date: createdRows[0]?.created_date || new Date().toISOString().slice(0, 10)
            }
        }
    };
}

async function handleRequest(req, res) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = url.pathname;
    if (path === "/" && (req.method === "GET" || req.method === "HEAD")) {
        res.writeHead(302, { Location: "/login.html", "Cache-Control": "no-store" });
        return res.end();
    }
    if (req.method === "POST" && path === "/api/webhooks/paymongo" ) {
        return handlePayMongoWebhook(req, res);
    }

    if ((req.method === "GET" || req.method === "HEAD") && path !== "/api" && !path.startsWith("/api/")) {
        return serveFrontendFile(req, res, url);
    }

    const origin = req.headers.origin;

    if (origin && !allowedOrigins.has(origin) && !isSameOriginRequest(origin, req)) {
        return sendJson(res, 403, {
            message: "This origin is not allowed."
        });
    }

    if (origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
    }

    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PATCH, DELETE, OPTIONS"
    );

    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization"
    );

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === "GET" && path === "/api/health") {
        await db.query("SELECT 1");

        return sendJson(res, 200, {
            status: "ok",
            database: "connected"
        });
    }

    const roomTypeMatch = path.match(/^\/api\/resorts\/(wavefront|villa_cruz)\/room-types$/);
    if (req.method === "GET" && roomTypeMatch) {
        const result = await getRoomTypes(roomTypeMatch[1], url);
        return sendJson(res, result.status, result.data);
    }

    const villaCustomerContentMatch = path.match(/^\/api\/resorts\/villa_cruz\/customer-content\/(overview|amenities|activities|events|gallery|location|rooms)$/);
    if (req.method === "GET" && villaCustomerContentMatch) {
        const section = villaCustomerContentMatch[1];
        if (section === "rooms") {
            const roomData = (await getRoomTypes("villa_cruz", url)).data;
            return sendJson(res, 200, { section, title: "Rooms & Rentals", items: roomData.roomTypes });
        }
        if (section === "amenities" || section === "events") {
            return sendJson(res, 200, await getPublicResortContent("villa_cruz", section === "events" ? "event" : "amenity"));
        }
        const content = getVillaCruzSection(section);
        return sendJson(res, content ? 200 : 404, content || { message: "Villa Cruz content not found." });
    }

    if (req.method === "GET" && path === "/api/resorts/villa_cruz/dashboard") {
        return sendJson(res, 200, await getVillaCruzDashboard(getAuthenticatedUser(req)));
    }

    if (req.method === "GET" && path === "/api/customer/profile") {
        return sendJson(res, 200, await getCustomerProfile(getAuthenticatedUser(req)));
    }

    if (req.method === "GET" && path === "/api/customer/favorites") {
        return sendJson(res, 200, await getCustomerFavorites(getAuthenticatedUser(req)));
    }

    const informationMatch = path.match(/^\/api\/resorts\/wavefront\/information\/([a-z-]+)$/);
    if (req.method === "GET" && informationMatch) {
        const data = await getWavefrontInformation(informationMatch[1]);
        return sendJson(res, 200, data);
    }

    if (req.method === "GET" && path === "/api/resorts/wavefront/offers") {
        return sendJson(res, 200, listWavefrontOffers());
    }

    if (req.method === "GET" && path === "/api/resorts/wavefront/reviews") {
        return sendJson(res, 200, await getResortReviews("wavefront", url));
    }

    if (req.method === "GET" && path === "/api/resorts/villa_cruz/reviews") {
        return sendJson(res, 200, await getResortReviews("villa_cruz", url));
    }

    const offerMatch = path.match(/^\/api\/resorts\/wavefront\/offers\/([a-z0-9-]+)$/);
    if (req.method === "GET" && offerMatch) {
        const offer = findWavefrontOffer(offerMatch[1]);
        if (!offer) return sendJson(res, 404, { message: "Offer not found." });
        return sendJson(res, 200, { offer });
    }

    if (req.method === "GET" && path === "/api/reservations/mine") {
        return sendJson(res, 200, (await getMyReservations(getAuthenticatedUser(req))).data);
    }

    if (req.method === "GET" && path === "/api/staff/guests") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await getStaffGuests());
    }

    if (req.method === "GET" && path === "/api/staff/rooms") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await getStaffRooms());
    }

    if (req.method === "GET" && path === "/api/staff/room-types") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await getStaffRoomTypes());
    }

    if (req.method === "GET" && path === "/api/staff/amenities") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await listStaffPublicContent("amenity"));
    }

    if (req.method === "GET" && path === "/api/staff/events") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await listStaffPublicContent("event"));
    }

    const staffRoomStatusMatch = path.match(/^\/api\/staff\/rooms\/(\d+)\/status$/);
    if (req.method === "PATCH" && staffRoomStatusMatch) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const body = await readJson(req);
        const result = await updateStaffRoomStatus(Number(staffRoomStatusMatch[1]), body, user);
        await recordAdminAudit(user, req, "UPDATE", "Rooms & Cottages", `Room ${staffRoomStatusMatch[1]} availability set to ${body.status}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "POST" && path === "/api/staff/rooms") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const body = await readJson(req);
        const result = await createStaffRoomUnits(user, body);
        await recordAdminAudit(user, req, "CREATE", "Rooms & Cottages", `Added ${body.quantity || 1} physical unit(s) to room type ${body.roomTypeId}.`);
        return sendJson(res, result.status, result.data);
    }

    const staffPublicContentMatch = path.match(/^\/api\/staff\/(amenities|events)(?:\/(\d+))?$/);
    if (staffPublicContentMatch && ["POST", "PATCH", "DELETE"].includes(req.method)) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const type = staffPublicContentMatch[1] === "events" ? "event" : "amenity";
        const id = staffPublicContentMatch[2] ? Number(staffPublicContentMatch[2]) : null;
        let result;
        if (req.method === "DELETE") {
            if (!id) throw httpError("An item id is required.");
            result = await deleteStaffPublicContent(type, id);
        } else {
            if (req.method === "PATCH" && !id) throw httpError("An item id is required.");
            result = await saveStaffPublicContent(type, id, await readJson(req));
        }
        await recordAdminAudit(user, req, req.method === "POST" ? "CREATE" : req.method === "DELETE" ? "DELETE" : "UPDATE", type === "event" ? "Events" : "Amenities", `${req.method === "DELETE" ? "Removed" : "Saved"} ${type} ${id || result.data?.id || "record"}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "GET" && path === "/api/staff/reservations/pending-payments") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, (await getPendingPaymentReservations()).data);
    }

    if (req.method === "GET" && path === "/api/staff/reservations") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, (await getStaffReservations()).data);
    }

    if (req.method === "GET" && path === "/api/staff/availability") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await getStaffAvailability(url));
    }

    if (req.method === "GET" && path === "/api/staff/payments") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, (await getStaffPayments()).data);
    }

    if (req.method === "GET" && path === "/api/staff/walkins") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, (await getStaffWalkins()).data);
    }

    if (req.method === "GET" && path === "/api/staff/dashboard") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, (await getStaffDashboardOverview()).data);
    }

    if (req.method === "GET" && path === "/api/staff/reports/overview") {
        getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await buildStaffReportSnapshot({
            from: url.searchParams.get("from"),
            to: url.searchParams.get("to"),
            resortCode: url.searchParams.get("resort") || "all"
        }));
    }

    if (req.method === "GET" && path === "/api/staff/reports/submissions") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, { reports: await getStaffReportSubmissions(user) });
    }

    if (req.method === "GET" && path === "/api/staff/notifications") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const notifications = await getStaffNotifications(user);
        const unread = notifications.filter(item => !item.isRead).length;
        const updates = notifications.filter(item => !["Reservation", "Walk-in Guest", "Payment"].includes(item.type)).length;
        return sendJson(res, 200, { notifications, summary: { total: notifications.length, unread, read: notifications.length - unread, updates } });
    }

    if (req.method === "PATCH" && path === "/api/staff/notifications/read-all") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        return sendJson(res, 200, await markStaffNotificationRead(user, null, true).then(result => result.data));
    }

    const staffNotificationReadMatch = path.match(/^\/api\/staff\/notifications\/(.+)\/read$/);
    if (req.method === "PATCH" && staffNotificationReadMatch) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        let notificationId;
        try { notificationId = decodeURIComponent(staffNotificationReadMatch[1]); }
        catch { throw httpError("Notification id is invalid."); }
        return sendJson(res, 200, await markStaffNotificationRead(user, notificationId).then(result => result.data));
    }

    if (req.method === "GET" && path === "/api/admin/reports/submissions") {
        getAuthenticatedUser(req, ["admin"]);
        return sendJson(res, 200, { reports: await getAdminStaffReportSubmissions() });
    }

    if (req.method === "GET" && path === "/api/admin/audit-logs") {
        getAuthenticatedUser(req, ["admin"]);
        return sendJson(res, 200, { logs: await getAdminAuditLogs() });
    }

    if (req.method === "GET" && path === "/api/admin/workspace") {
        getAuthenticatedUser(req, ["admin"]);
        return sendJson(res, 200, await getAdminWorkspace());
    }

    if (req.method === "POST" && path === "/api/admin/customers") {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await registerCustomer({
            fullName: body.fullName,
            email: body.email,
            phone: body.phone,
            password: body.password,
            confirmPassword: body.confirmPassword,
            userType: "guest",
            termsAccepted: body.termsAccepted === true
        });
        await recordAdminAudit(user, req, "CREATE", "Customers", `Created customer account for ${String(body.fullName || "Customer").slice(0, 150)}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "POST" && path === "/api/admin/walkins") {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await createAdminWalkinBatch(user, body);
        await recordAdminAudit(user, req, "CREATE", "Reservations", `Created walk-in booking for ${String(body.guestName || "Guest").slice(0, 150)}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "GET" && path === "/api/admin/room-types") {
        getAuthenticatedUser(req, ["admin"]);
        return sendJson(res, 200, { roomTypes: await getAdminRoomTypes() });
    }
    const adminRoomTypeMatch = path.match(/^\/api\/admin\/room-types\/(\d+)$/);
    if (req.method === "PATCH" && adminRoomTypeMatch) {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await saveAdminRoomType(body, Number(adminRoomTypeMatch[1]));
        await recordAdminAudit(user, req, "UPDATE", "Rooms & Cottages", `Updated room type ${String(body.name || adminRoomTypeMatch[1]).slice(0, 120)}.`);
        return sendJson(res, result.status, result.data);
    }
    if (req.method === "POST" && path === "/api/admin/room-types") {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await saveAdminRoomType(body);
        await recordAdminAudit(user, req, "CREATE", "Rooms & Cottages", `Created room type ${String(body.name || "Room type").slice(0, 120)}.`);
        return sendJson(res, result.status, result.data);
    }
    const adminPaymentStatusMatch = path.match(/^\/api\/admin\/payments\/(\d+)\/status$/);
    if (req.method === "PATCH" && adminPaymentStatusMatch) {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await decideAdminPayment(user, Number(adminPaymentStatusMatch[1]), body);
        await recordAdminAudit(user, req, "UPDATE", "Payments", `Payment ${adminPaymentStatusMatch[1]} was ${body.status === "verified" ? "verified" : "rejected"}.`);
        return sendJson(res, result.status, result.data);
    }
    const adminAccountMatch = path.match(/^\/api\/admin\/accounts\/(\d+)$/);
    if (req.method === "PATCH" && adminAccountMatch) {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await updateAdminAccount(user, Number(adminAccountMatch[1]), body);
        await recordAdminAudit(user, req, "UPDATE", "Accounts", `Updated account ${adminAccountMatch[1]}.`);
        return sendJson(res, result.status, result.data);
    }
    if (path === "/api/admin/settings" && req.method === "GET") {
        getAuthenticatedUser(req, ["admin"]);
        await ensureAdminSettingsTable();
        const [rows] = await db.execute('SELECT settings_json, updated_at FROM admin_settings WHERE settings_id = 1 LIMIT 1');
        return sendJson(res, 200, { settings: rows.length ? parseJsonColumn(rows[0].settings_json, {}) : {}, updatedAt: rows[0]?.updated_at || null });
    }
    if (path === "/api/admin/settings" && req.method === "PATCH") {
        const user = getAuthenticatedUser(req, ["admin"]);
        await ensureAdminSettingsTable();
        const body = await readJson(req);
        if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) throw httpError('Send settings as an object.');
        const serialized = JSON.stringify(body.settings);
        if (serialized.length > 10000) throw httpError('Settings data is too large.', 413);
        await db.execute(
            `INSERT INTO admin_settings (settings_id, settings_json, updated_by) VALUES (1, ?, ?)
             ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json), updated_by = VALUES(updated_by)`, [serialized, user.userId]
        );
        await recordAdminAudit(user, req, "UPDATE", "System Settings", "Updated administrator system settings.");
        return sendJson(res, 200, { message: 'Settings saved to the shared database.', settings: body.settings });
    }

    const adminReportReviewMatch = path.match(/^\/api\/admin\/reports\/submissions\/(\d+)$/);
    if (req.method === "PATCH" && adminReportReviewMatch) {
        const user = getAuthenticatedUser(req, ["admin"]);
        const body = await readJson(req);
        const result = await reviewStaffReport(user, Number(adminReportReviewMatch[1]), body);
        await recordAdminAudit(user, req, "UPDATE", "Reports", `Reviewed report ${adminReportReviewMatch[1]} as ${body.status}.`);
        return sendJson(res, result.status, result.data);
    }

    const staffReservationStatusMatch = path.match(/^\/api\/staff\/reservations\/(\d+)\/status$/);
    if (req.method === "PATCH" && staffReservationStatusMatch) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const body = await readJson(req);
        const result = await updateStaffReservationStatus(Number(staffReservationStatusMatch[1]), body);
        await recordAdminAudit(user, req, "UPDATE", "Reservations", `Reservation ${staffReservationStatusMatch[1]} status changed to ${body.status}.`);
        return sendJson(res, result.status, result.data);
    }

    const staffWalkinMatch = path.match(/^\/api\/staff\/walkins\/(\d+)$/);
    if (req.method === "PATCH" && staffWalkinMatch) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const body = await readJson(req);
        const result = await updateStaffWalkin(Number(staffWalkinMatch[1]), body);
        await recordAdminAudit(user, req, "UPDATE", "Walk-in Guests", `Walk-in ${staffWalkinMatch[1]} status changed to ${body.status}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "DELETE" && staffWalkinMatch) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const result = await deleteStaffWalkin(Number(staffWalkinMatch[1]));
        await recordAdminAudit(user, req, "DELETE", "Walk-in Guests", `Deleted walk-in reservation ${staffWalkinMatch[1]}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method === "POST" && path === "/api/staff/walkins") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const body = await readJson(req);
        const result = await createStaffWalkin(user, body);
        await recordAdminAudit(user, req, "CREATE", "Walk-in Guests", `Created walk-in booking for ${String(body.guestName || "Guest").slice(0, 150)}.`);
        return sendJson(res, result.status, result.data);
    }

    if (req.method !== "POST") {
        return sendJson(res, 404, {
            message: "Endpoint not found."
        });
    }

    const body = await readJson(req);
    let result;

    if (path === "/api/auth/register") {
        result = await registerCustomer(body);
    } else if (path === "/api/auth/resend-verification") {
        result = await resendVerification(body, req.socket.remoteAddress);
    } else if (path === "/api/auth/verify-email") {
        result = await verifyEmail(body);
    } else if (path === "/api/auth/login") {
        result = await loginCustomer(body);
        if (["admin", "staff"].includes(result.data.user.role)) {
            await recordAdminAudit({ userId: Number(result.data.user.userId) }, req, "LOGIN", "Authentication", `${result.data.user.role} account signed in.`);
        }
    } else if (path === "/api/resorts/wavefront/reviews") {
        result = await createResortReview("wavefront", getAuthenticatedUser(req), body);
    } else if (path === "/api/resorts/villa_cruz/reviews") {
        result = await createResortReview("villa_cruz", getAuthenticatedUser(req), body);
    } else if (path === "/api/customer/profile") {
        result = await updateCustomerProfile(getAuthenticatedUser(req), body);
    } else if (path === "/api/customer/password") {
        result = await changeCustomerPassword(getAuthenticatedUser(req), body);
    } else if (path === "/api/customer/favorites") {
        result = await addCustomerFavorite(getAuthenticatedUser(req), body);
    } else if (path.match(/^\/api\/customer\/favorites\/\d+\/remove$/)) {
        result = await removeCustomerFavorite(getAuthenticatedUser(req), Number(path.split("/")[4]));
    } else if (path === "/api/reservations/wavefront") {
        result = await createReservation(req, getAuthenticatedUser(req), body, "wavefront");
    } else if (path === "/api/reservations/villa_cruz") {
        result = await createReservation(req, getAuthenticatedUser(req), body, "villa_cruz");
    } else if (path.match(/^\/api\/reservations\/\d+\/cancel$/)) {
        result = await cancelMyReservation(
            getAuthenticatedUser(req),
            Number(path.split("/")[3])
        );
    } else if (path === "/api/staff/payments") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        result = await recordStaffReservationPayment(user, body);
        await recordAdminAudit(user, req, "CREATE", "Payments", `Recorded a payment for reservation ${body.reservationId}.`);
    } else if (path === "/api/staff/reports/submissions") {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        const reportType = String(body.reportType || "Overview").trim();
        if (!reportType || reportType.length > 80) throw httpError("Enter a valid report type.");
        const snapshot = await buildStaffReportSnapshot({ from: body.from, to: body.to, resortCode: body.resortCode || "all" });
        await ensureStaffReportTable();
        const [inserted] = await db.execute(
            `INSERT INTO staff_report_submissions (report_type, resort_code, date_from, date_to, snapshot, submitted_by)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [reportType, snapshot.filters.resortCode, snapshot.filters.from, snapshot.filters.to, JSON.stringify(snapshot), user.userId]
        );
        result = { status: 201, data: { message: "Report submitted to admin for review.", reportId: Number(inserted.insertId) } };
        await recordAdminAudit(user, req, "CREATE", "Reports", `Submitted ${reportType} report for ${snapshot.filters.from} to ${snapshot.filters.to}.`);
    } else if (path.match(/^\/api\/staff\/reservations\/\d+\/payment-decision$/)) {
        const user = getAuthenticatedUser(req, ["staff", "admin"]);
        result = await decideReservationPayment(
            user,
            Number(path.split("/")[4]),
            body
        );
        await recordAdminAudit(user, req, "UPDATE", "Payments", `Reviewed payment for reservation ${path.split("/")[4]}.`);
    } else {
        return sendJson(res, 404, {
            message: "Endpoint not found."
        });
    }

    return sendJson(res, result.status, result.data);
}

const server = http.createServer((req, res) => {
    handleRequest(req, res).catch(error => {
        if (!error.statusCode || error.statusCode >= 500) console.error(error);

        if (res.headersSent) {
            return res.end();
        }

        let status = error.statusCode || 500;
        let message = error.message || "An unexpected error occurred.";

        if (error.code === "ER_DUP_ENTRY") {
            status = 409;
            message = req.url.includes("/api/reservations/")
                ? "This payment reference was already used. Check the reference and try again."
                : "An account with this email already exists.";
        }

        if (status >= 500 && process.env.NODE_ENV === "production") {
            message = "A server error occurred.";
        }

        sendJson(res, status, { message });
    });
});

let staleCheckoutCleanupRunning = false;
const staleCheckoutTimer = setInterval(async () => {
    if (staleCheckoutCleanupRunning) return;
    staleCheckoutCleanupRunning = true;
    try { await expireStalePayMongoReservations(); }
    catch (error) { console.error("PayMongo checkout cleanup failed:", error.message); }
    finally { staleCheckoutCleanupRunning = false; }
}, 60_000);
staleCheckoutTimer.unref();
setTimeout(() => {
    if (!staleCheckoutCleanupRunning) {
        staleCheckoutCleanupRunning = true;
        expireStalePayMongoReservations()
            .catch(error => console.error("PayMongo checkout cleanup failed:", error.message))
            .finally(() => { staleCheckoutCleanupRunning = false; });
    }
}, 5_000).unref();
server.listen(PORT, () => {
    console.log(`Backend API running at http://localhost:${PORT}`);
});
