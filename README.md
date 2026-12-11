<div align="center">

# 📋 AttendZen

### Smart classroom attendance with real-time updates, join requests and class chat

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

**[🚀 Live Demo](https://smart-attendzen.netlify.app/)**

</div>

---

## 📖 About

**AttendZen** replaces paper registers with a simple, real-time attendance system. A teacher creates a class and shares its code, students send a join request with their roll number, and attendance is marked in two steps so mistakes are caught before students are notified for good.

There are no fixed account types. **Any user can create classes (and become the teacher of those) and join other classes (as a student)**, so one account can do both.

---

## ✨ Features

### 🔐 Authentication
- Sign up with name, email, mobile and password
- **Email OTP verification** (6-digit code, valid for 10 minutes) sent through Resend
- Unverified users are asked to verify before they can log in; resend OTP supported
- **Forgot / reset password** with OTP
- Editable profile (name, mobile, password)

### 🏫 Classes
- Create a class with a name and subject; a unique **6-character class code** is generated
- Students join using the class code and their **roll number**
- Teachers **accept or reject** requests and get notified instantly
- Teachers can remove a student or delete a class (delete needs a typed confirmation)
- Separate "Teaching" and "Enrolled" views on the dashboard, with search

### ✅ Attendance
- Mark each student **present or absent** (with a *mark all* shortcut) for any date
- **Two-step flow**: *Confirm* sends a preview notification to students, *Submit* finalizes the record
- One attendance record per class per day; re-submitting updates that day
- **History** tab for teachers and **My Attendance** tab for students
- Attendance percentage with colour coding: 🟢 75% and above, 🟡 50 to 74%, 🔴 below 50%

### 💬 Class Chat
- One chat room per class
- Text messages plus **image and PDF sharing** (JPG, PNG, GIF, WebP, PDF up to 10 MB)
- **Typing indicators** and **live online presence**
- Teachers can **mute or unmute** students
- Delete a message: the author within 60 seconds, the teacher at any time
- Paginated message history (50 per page)

### 🔔 Real-time Notifications
- Saved in the database and shown as toast alerts
- Triggered by join requests, request decisions, attendance updates, class changes and chat messages
- Mark all as read or clear them

---

## 🔄 How It Works

1. **Sign up** and verify your email with the OTP.
2. **Teacher** creates a class and shares the generated class code.
3. **Student** enters the code and roll number to send a join request.
4. **Teacher** accepts the request, and the student sees the class instantly.
5. **Teacher** marks attendance, confirms it to preview the result for students, then submits it.
6. **Students** Sure with notification Present/Absent in realtime, check their attendance percentage and talk to the class in chat.

---

## 🛠️ Tech Stack

| Layer           | Technologies                                                                  |
|-----------------|-------------------------------------------------------------------------------|
| **Frontend**    | React 19, Vite, React Router 7, Axios, Socket.IO Client, React Icons          |
| **Backend**     | Node.js (ES Modules), Express 5, Socket.IO, JSON Web Tokens, bcryptjs, Multer |
| **Database**    | MongoDB Atlas with Mongoose                                                   |
| **Email**       | Resend                                                                        |
| **Deployment**  | Netlify (frontend), Render (backend)                                          |
|-------------------------------------------------------------------------------------------------|
---

## 📁 Project Structure

```
AttendZen/
├── backend/
│   ├── config/           # MongoDB connection
│   ├── controllers/      # auth, class, request, attendance, chat, notification
│   ├── middleware/       # JWT protect middleware
│   ├── models/           # User, Class, JoinRequest, Attendance,
│   │                     # ChatGroup, Message, Notification
│   ├── routers/          # REST routes
│   ├── utils/            # email sender, file upload (Multer)
│   └── server.js         # Express app + Socket.IO server
│
└── frontend/
    └── src/
        ├── components/   # layout, class card, chat, toast notifications
        ├── config/       # API base URL
        ├── context/      # Auth, Socket, Notification providers
        └── pages/        # Login, Signup, VerifyEmail, ForgotPassword,
                          # Dashboard, ClassDetail, Profile
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- A MongoDB Atlas connection string
- A [Resend](https://resend.com) API key (for OTP emails)

### 1. Clone the repository

```bash
git clone https://github.com/ShivamKumar223/AttendZen.git
cd AttendZen
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file:

```env
PORT=5000
ATLAS_URL=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=your_verified_sender_email
RESEND_FROM_NAME=AttendZen
```

```bash
npm start
```

### 3. Set up the frontend

```bash
cd frontend
npm install
npm run dev
```

The app opens at `http://localhost:5173` and automatically talks to `http://localhost:5000/api` when running locally (see `src/config/api.js`).

---

## 🔌 API Overview

All routes are prefixed with `/api`. Everything except authentication needs a `Bearer` token.

| Prefix            | Highlights                                                                          |
|-------------------|-------------------------------------------------------------------------------------|
| `/auth`           | register, login, verify-otp, resend-otp, forgot-password, reset-password, profile   |
| `/classes`        | create class, list my classes, search by code, remove student, delete class         |
| `/requests`       | send join request, list pending requests, accept / reject                           |
| `/attendance`     | notify (preview), submit, class history, student history                            |
| `/chat`           | get or create group, messages (paginated), send with media, delete, block / unblock |
| `/notifications`  | list, mark all read, delete one, clear all                                          |
|---------------------------------------------------------------------------------------------------------|

### Real-time events (Socket.IO)

`new-join-request` · `request-response` · `class-updated` · `attendance-notification` · `attendance-updated` · `student-removed` · `class-deleted` · `new-message` · `delete-message` · `user-typing` · `room-presence` · `chat-block-status`

---

## 🔐 Security

- Passwords hashed with **bcrypt**
- **JWT** authentication with a 1-day expiry
- Email verification required before login, with OTPs that expire in 10 minutes
- Only the class teacher can remove students, delete the class, or mute / unmute chat members
- Chat access is limited to the class teacher and enrolled students
- File uploads restricted by type and limited to 10 MB

---

## 🗺️ Roadmap

- [] Cloud storage (S3 / Cloudinary) for chat media
- [] Attendance reports export (PDF / CSV)
- [] Low-attendance alerts for students
- [] Automated tests

---

## 📸 Screenshots


![Dashboard](./screenshots/image.png)
![Class](./screenshots/image-4.png)
![Class Chat](./screenshots/image-1.png)
![Students](./screenshots/image-2.png)
![Student detail](./screenshots/image-3.png)
---

## 👨‍💻 Author

**Shivam Kumar**
[GitHub](https://github.com/ShivamKumar223) · [Portfolio](https://shivam-fullstack-developer.netlify.app/)

---

<div align="center">

⭐ If you found this project useful, consider giving it a star.

</div>
