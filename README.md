# AeroDrive — Full-Stack Cloud File Manager

**Live Demo:** [https://cloud-file-manager-1.onrender.com](https://cloud-file-manager-1.onrender.com)

A full-stack cloud file storage and management web application built with React, TypeScript, Express, and SQLite.

## Features
- **Instant Demo & JWT Auth:** Register/login or click **Continue with Demo Account** (`demo@aerodrive.app`) pre-seeded with sample folders and files.
- **File & Folder Management:** Nested folders with clickable breadcrumbs, rename, move to folder, starred favorites, and Trash restore/delete.
- **Drag-and-Drop Uploads & Previews:** Multi-file upload progress tray, Grid/List view toggle, search/filters, and previews for images, PDFs, audio/video, and code files.
- **Shareable Links:** Generate public links with **Viewer** or **Editor** permissions.

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Node.js, Express, Multer
- **Database & Storage:** SQLite (`better-sqlite3`) + Pluggable `LocalStorageProvider`

## Local Setup
```bash
git clone [https://github.com/Dhileep-an/Cloud-file-manager-.git](https://github.com/Dhileep-an/Cloud-file-manager-.git)
cd Cloud-file-manager-
npm install
npm --prefix client install --include=dev
npm --prefix server install
npm --prefix server run seed
npm run dev
