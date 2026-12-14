<div align="center">

# 🎓 DIU SmartAdmit

**AI-powered admission and career guidance system for Daffodil International University**

![Flutter](https://img.shields.io/badge/Flutter-3.x-02569B?logo=flutter&logoColor=white)
![Dart](https://img.shields.io/badge/Dart-3.x-0175C2?logo=dart&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-6+-47A248?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow)

<img src="docs/screenshots/03_dashboard.jpg" alt="SmartAdmit dashboard" width="850">

</div>

---

## 📌 About

After HSC, many students find it hard to choose the right department. Brochures and websites give everyone the same information, advisors are only available during office hours, and parents often find English material hard to follow.

**DIU SmartAdmit** gives every student personal guidance. A student registers, answers a short step-by-step assessment (GPA, group, subjects, interests, career goal and budget) and gets the **top 3 DIU departments** with a match score, reasons, a possible scholarship waiver and a four-year career roadmap. Parents get a simple summary in **English and Bangla**.

> SmartAdmit gives guidance only. It does not make or predict official admission decisions.

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 Authentication | Register, log in, log out, restore session with a signed token |
| 🧭 Guided assessment | Step-by-step chat that validates every answer |
| 🎯 Recommendation | Top 3 departments scored on Academic 30%, Interest 25%, Career 25%, Practical 20% |
| 🎓 Scholarship estimate | Possible tuition waiver based on GPA |
| 🗺️ Career roadmap | Year-by-year plan for each department |
| 👨‍👩‍👧 Parent Mode | Summary in English and Bangla, copy or share |
| 💬 Ask AI | Admission Q&A (rule-based, optional OpenAI for free chat) |
| 📄 Report | Downloadable admission report |
| 🏛️ Departments | 11 DIU departments with fees, careers and analytics |
| ❓ FAQ | Common admission questions |
| 🛡️ Admin API | Statistics, profiles, reports and popular questions (admin role only) |

## 📸 Screenshots

| Register | Login |
|---|---|
| <img src="docs/screenshots/01_register.jpg" width="420"> | <img src="docs/screenshots/02_login.jpg" width="420"> |
| **AI Chat & Assessment** | **Recommendation** |
| <img src="docs/screenshots/04_ai_chat_assessment.jpg" width="420"> | <img src="docs/screenshots/06_recommendation.jpg" width="420"> |
| **Career Roadmap** | **Parent Mode** |
| <img src="docs/screenshots/08_career_roadmap.jpg" width="420"> | <img src="docs/screenshots/09_parent_mode.jpg" width="420"> |
| **Departments** | **My Profile** |
| <img src="docs/screenshots/07_departments.jpg" width="420"> | <img src="docs/screenshots/05_profile.jpg" width="420"> |
| **Information Center** | **Admission Journey** |
| <img src="docs/screenshots/12_information_center.jpg" width="420"> | <img src="docs/screenshots/13_admission_journey.jpg" width="420"> |
| **Download Report** | **FAQ** |
| <img src="docs/screenshots/10_report.jpg" width="420"> | <img src="docs/screenshots/11_faq.jpg" width="420"> |

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Flutter 3.x (Dart), Provider state management |
| Backend | Node.js 18+, Express 4, Helmet, CORS, express-rate-limit |
| Database | MongoDB 6+ with Mongoose 7 |
| Intelligence | Rule-based assessment and weighted scoring engine, optional OpenAI API |

## 🏗️ Architecture

<img src="docs/diagrams/system_architecture.png" alt="System architecture" width="800">

More diagrams: [Use case](docs/diagrams/use_case_diagram.png) · [Activity](docs/diagrams/activity_diagram.png) · [ER diagram](docs/diagrams/er_diagram.png)

## 🚀 Getting Started

### Prerequisites

| Tool | Version |
|---|---|
| Node.js | 18 or newer |
| MongoDB | 6 or newer (local) or MongoDB Atlas |
| Flutter SDK | 3.x |
| Git | any recent version |

### 1. Clone

```bash
git clone https://github.com/mredul0007/DIU-SmartAdmit.git
cd DIU-SmartAdmit
```

### 2. Backend

```bash
cd backend
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set MONGO_URI and JWT_SECRET (OPENAI_API_KEY is optional)
npm install
npm run dev                 # http://localhost:3000
```

Check `http://localhost:3000/api/health`. Departments and FAQs are seeded automatically on the first run.

> Updating from an older version? Drop the `departments` collection once and restart the backend so the departments are seeded again with all fields.

### 3. Flutter app

```bash
cd ../flutter_app
flutter pub get
flutter run -d chrome       # or: flutter run (Android)
```

Set the API address in `flutter_app/lib/utils/constants.dart`:

| Where the app runs | `baseUrl` |
|---|---|
| Chrome / iOS simulator | `http://localhost:3000/api` |
| Android emulator | `http://10.0.2.2:3000/api` |
| Physical phone | `http://<your-PC-LAN-IP>:3000/api` |

### 4. Create an admin (optional)

Register normally in the app, then:

```bash
mongosh smartadmit --eval 'db.users.updateOne({ email: "admin@diu.edu.bd" }, { $set: { role: "admin" } })'
```

## ⚙️ Environment Variables (`backend/.env`)

| Name | Required | Example |
|---|---|---|
| `PORT` | no | `3000` |
| `MONGO_URI` | yes | `mongodb://localhost:27017/smartadmit` |
| `JWT_SECRET` | yes | a long random string |
| `OPENAI_API_KEY` | no | `sk-...` |

## 🔌 API Overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a student account |
| POST | `/api/auth/login` | Public | Log in and receive a token |
| GET | `/api/auth/me` | Token | Restore the session |
| POST | `/api/chat` | Public | Chat and guided assessment |
| GET, DELETE | `/api/chat/history/:sessionId` | Public | Read or clear chat history |
| GET | `/api/departments`, `/api/departments/:code` | Public | Department list and details |
| POST | `/api/recommend` | Public | GPA-based recommendation |
| GET | `/api/faq` | Public | FAQ list |
| GET, PUT, DELETE | `/api/profile/:sessionId` | Public | Read, update or reset a profile |
| GET | `/api/profile/:sessionId/recommendation` | Public | Saved recommendation |
| POST, GET | `/api/report`, `/api/report/:sessionId` | Public | Generate or fetch a report |
| GET | `/api/admin/*` | **Admin** | Dashboard, profiles, recommendations, reports, questions |
| GET | `/api/health` | Public | Health check |

## 📁 Project Structure

```
DIU-SmartAdmit/
├── backend/
│   ├── server.js              Express entry point
│   ├── config/db.js           MongoDB connection + seed data
│   ├── models/                Mongoose models
│   ├── routes/                API routes
│   ├── controllers/           Request handlers
│   ├── services/              Recommendation engine
│   ├── middleware/            auth.js (RBAC), errorHandler.js
│   └── utils/                 agentEngine, confidenceEngine, aiEngine, pdfGenerator
├── flutter_app/
│   └── lib/
│       ├── models/  providers/  screens/  services/  utils/  widgets/
└── docs/
    ├── screenshots/           App screenshots
    └── diagrams/              Architecture, use case, activity, ER diagrams
```

## 🗺️ Roadmap

- [ ] Admin dashboard inside the app
- [ ] Live Information Center and Admission Journey linked to student progress
- [ ] Bangla chat and voice input
- [ ] Link to the official DIU admission portal
- [ ] bcrypt password hashing and token expiry
- [ ] Automated tests (Jest, Flutter widget tests)

## 👥 Team Strike

| Name | Student ID | Role |
|---|---|---|
| Tanjir Ahmed Fardin | 232-35-411 | Team Lead, Flutter Developer |
| Md Mredul Hasan | 232-35-766 | Backend Developer |
| Md Mukul Hossain | 232-35-765 | Research and Testing |

**Course:** SE311 Software Engineering Design Capstone Project, Fall 2026
**Supervisor:** Md. Rashedul Alam, Lecturer, Department of Software Engineering, Daffodil International University

## 📄 License

This project is licensed under the [MIT License](LICENSE).
