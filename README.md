# The Saffron Table

A responsive restaurant website and reservation-request app built with semantic HTML, modern CSS, browser JavaScript, and a small Node.js API. It runs locally without third-party packages.

## Features

- Responsive landing page with story, service highlights, opening hours, and contact section
- Searchable menu with category filters, dietary labels, prices, and food photography
- Events section with event details and reservation shortcuts
- Reservation form with client and server validation
- Booking reference codes and local JSON persistence
- Accessible controls and reduced-motion support
- No external JavaScript dependencies

## Run locally

Requirements: Node.js 20 or newer.

1. Open this folder in a terminal.
2. Run: npm start
3. Open http://localhost:4173 in a browser.
4. Submit a sample request. It is saved to data/reservations.json.

For automatic server restart while editing, run: npm run dev

## Project structure

- server.js — Node HTTP server, API routes, validation, and local persistence
- public/index.html — page structure
- public/styles.css — responsive visual system
- public/app.js — menu search, filters, events, and reservation flow
- data/ — local reservation storage; real booking records are ignored by Git

## API

- GET /api/health — server status
- GET /api/menu — menu entries
- GET /api/events — event details
- POST /api/reservations — validate and save a reservation request

Reservation requests are not confirmed bookings. The restaurant should confirm availability with the guest.

## Before using this for a real restaurant

This demo stores guest contact details in a local JSON file. The file is excluded from Git, but this is not a production database and the server does not send email or text confirmations. Before accepting real customers, connect a secure database and notification service, add a staff-only booking dashboard, set the correct business hours and time zone, and publish behind HTTPS. Do not commit guest information.

Replace sample branding, menu, prices, events, address, and contact details with approved real information. Food photos are loaded from Unsplash and need an internet connection.

## Publish the source on GitHub

Create an empty repository on GitHub, then run these commands from this folder (replace the URL with your repository URL):

- git init
- git add .
- git commit -m "Build restaurant reservation app"
- git branch -M main
- git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
- git push -u origin main

This app needs a Node.js host to run its API. GitHub Pages can host static files but cannot run this Node server. For a live demo, use a Node.js hosting provider and configure persistent storage or a managed database for reservations.
