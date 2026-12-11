"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const RESERVATIONS_FILE = path.join(DATA_DIR, "reservations.json");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";

const MENU = [
  { id: "smoked-broccoli", name: "Charred Tandoori Broccoli", category: "starters", description: "Coal-roasted florets, hung curd, toasted almond and lime.", price: 340, dietary: ["Vegetarian", "Gluten-free"], featured: true, image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1000&q=85" },
  { id: "beetroot-chaat", name: "Beetroot & Citrus Chaat", category: "starters", description: "Sweet beetroot, orange, crisp sev and bright tamarind.", price: 290, dietary: ["Vegetarian", "Vegan"], featured: false, image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85" },
  { id: "paneer-tikka", name: "Smoked Paneer Tikka", category: "starters", description: "House-marinated paneer, charred peppers and mint chutney.", price: 390, dietary: ["Vegetarian", "Signature"], featured: true, image: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=1000&q=85" },
  { id: "paneer-lababdar", name: "Paneer Lababdar", category: "mains", description: "Soft paneer in a slow-cooked tomato and cashew gravy.", price: 520, dietary: ["Vegetarian", "Signature"], featured: false, image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=1000&q=85" },
  { id: "dum-biryani", name: "Saffron Dum Biryani", category: "mains", description: "Fragrant basmati, seasonal vegetables and cooling raita.", price: 480, dietary: ["Vegetarian", "Gluten-free"], featured: true, image: "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1000&q=85" },
  { id: "tandoori-chicken", name: "Tandoori Chicken", category: "mains", description: "Yogurt-marinated chicken, cooked over charcoal.", price: 640, dietary: ["Gluten-free", "Signature"], featured: false, image: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=1000&q=85" },
  { id: "pistachio-kulfi", name: "Pistachio Kulfi", category: "desserts", description: "Slow-set malai kulfi, pistachio crumb and rose.", price: 220, dietary: ["Vegetarian"], featured: false, image: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=1000&q=85" },
  { id: "gulkand-cheesecake", name: "Gulkand Cheesecake", category: "desserts", description: "Baked cheesecake with rose, berry and biscuit crumb.", price: 310, dietary: ["Vegetarian", "Signature"], featured: true, image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1000&q=85" },
  { id: "kokum-spritz", name: "Kokum & Lime Spritz", category: "drinks", description: "Kokum, fresh lime, soda and a hint of roasted cumin.", price: 190, dietary: ["Vegan", "House favourite"], featured: false, image: "https://images.unsplash.com/photo-1513558161293-cdaf765edfd7?auto=format&fit=crop&w=1000&q=85" }
];

const EVENTS = [
  { id: "friday-sessions", label: "Every Friday · 7:30 PM", title: "The Friday Sessions", description: "A relaxed evening of live acoustic music, seasonal plates and our house-made cocktails.", image: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=85", occasion: "Friday Live Music" },
  { id: "sunday-table", label: "Every Sunday · 12:00–4:00 PM", title: "The Sunday Table", description: "A generous family-style lunch with sharing plates and a changing chef’s special.", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=85", occasion: "Sunday Long Lunch" },
  { id: "chef-table", label: "One Saturday each month", title: "A Seat at the Chef’s Table", description: "A guided seasonal tasting menu. Contact us to ask about the next date and availability.", image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=85", occasion: "Chef’s Table" }
];

const TIMES = ["12:00", "12:30", "13:00", "13:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];
let writeQueue = Promise.resolve();

function sendJson(response, statusCode, value) {
  const body = JSON.stringify(value);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(body);
}

async function readRequestBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 12000) {
      const error = new Error("Request is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Please submit valid form data.");
    error.statusCode = error.statusCode || 400;
    throw error;
  }
}

function todayLocalDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function validateReservation(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Please submit valid reservation details." };
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const phoneDigits = phone.replace(/\D/g, "");
  const date = String(body.date || "");
  const time = String(body.time || "");
  const guests = Number(body.guests);
  const occasion = String(body.occasion || "").trim().slice(0, 80);
  const notes = String(body.notes || "").trim().slice(0, 500);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + "T00:00:00.000Z") : null;
  const isRealDate = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;

  if (name.length < 2 || name.length > 80) return { error: "Please enter a name between 2 and 80 characters." };
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };
  if (phoneDigits.length < 8 || phoneDigits.length > 15) return { error: "Please enter a phone number with 8 to 15 digits." };
  if (!isRealDate || date < todayLocalDate()) return { error: "Please choose today or a future date." };
  if (!TIMES.includes(time)) return { error: "Please choose one of the available sitting times." };
  if (!Number.isInteger(guests) || guests < 1 || guests > 12) return { error: "Reservations can be made for 1 to 12 guests online." };

  return { value: { name, email, phone, date, time, guests, occasion, notes } };
}

async function saveReservation(record) {
  const operation = writeQueue.then(async () => {
    const current = JSON.parse(await fs.readFile(RESERVATIONS_FILE, "utf8"));
    current.push(record);
    const temporaryFile = RESERVATIONS_FILE + ".tmp";
    await fs.writeFile(temporaryFile, JSON.stringify(current, null, 2), "utf8");
    await fs.rename(temporaryFile, RESERVATIONS_FILE);
  });

  writeQueue = operation.catch(() => {});
  return operation;
}

async function handleReservation(request, response) {
  let body;
  try {
    body = await readRequestBody(request);
  } catch (error) {
    return sendJson(response, error.statusCode || 400, { error: error.message });
  }

  const validation = validateReservation(body);
  if (validation.error) return sendJson(response, 422, { error: validation.error });

  const reference = "ST-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  const record = {
    id: crypto.randomUUID(),
    reference,
    ...validation.value,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  try {
    await saveReservation(record);
    return sendJson(response, 201, {
      message: "Your request has been received. The restaurant will confirm availability.",
      reference
    });
  } catch (error) {
    console.error("Could not save reservation:", error.message);
    return sendJson(response, 500, { error: "We could not save your request. Please try again." });
  }
}

function contentTypeFor(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon"
  };
  return types[extension] || "application/octet-stream";
}

async function serveStatic(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    response.writeHead(400);
    return response.end("Bad request");
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, relativePath);
  const relative = path.relative(PUBLIC_DIR, filePath);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    response.writeHead(403);
    return response.end("Forbidden");
  }

  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypeFor(filePath),
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    if (request.method === "HEAD") return response.end();
    return response.end(content);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return response.end("Page not found");
    }
    console.error("Static file error:", error.message);
    response.writeHead(500);
    return response.end("Unable to load this page");
  }
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, "http://localhost");
  const pathname = requestUrl.pathname;

  if (request.method === "GET" && pathname === "/api/health") return sendJson(response, 200, { status: "ok", name: "The Saffron Table API" });
  if (request.method === "GET" && pathname === "/api/menu") return sendJson(response, 200, MENU);
  if (request.method === "GET" && pathname === "/api/events") return sendJson(response, 200, EVENTS);
  if (request.method === "POST" && pathname === "/api/reservations") return handleReservation(request, response);
  if (pathname.startsWith("/api/")) return sendJson(response, 404, { error: "API route not found." });

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    return response.end("Method not allowed");
  }
  return serveStatic(request, response, pathname);
}

async function start() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(RESERVATIONS_FILE);
  } catch {
    await fs.writeFile(RESERVATIONS_FILE, "[]\n", "utf8");
  }

  const server = http.createServer((request, response) => {
    handleRequest(request, response).catch(error => {
      console.error("Request error:", error.message);
      if (!response.headersSent) sendJson(response, 500, { error: "Something went wrong." });
      else response.end();
    });
  });

  server.listen(PORT, HOST, () => {
    console.log("The Saffron Table is running at http://localhost:" + PORT);
  });
}

start().catch(error => {
  console.error("Could not start the app:", error.message);
  process.exitCode = 1;
});
