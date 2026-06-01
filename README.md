# 📊 FinTrack AI — Intelligent Personal Finance Tracker

<div align="center">
  <img src="./logo.png" width="120" height="120" alt="FinTrack AI Logo" style="border-radius: 28px; box-shadow: 0 10px 25px rgba(0,0,0,0.15);" />
  
  <h3>Smart Personal Expense Tracking Powered by Gemini AI</h3>

  [![React](https://img.shields.io/badge/React-19.0.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
  [![Capacitor](https://img.shields.io/badge/Capacitor-8.3.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com)
  [![Vite](https://img.shields.io/badge/Vite-6.2.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.8.2-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
  [![Gemini AI](https://img.shields.io/badge/Gemini_AI-Google-F3B61F?style=for-the-badge&logo=google-gemini&logoColor=black)](https://deepmind.google/technologies/gemini/)
</div>

---

**FinTrack AI** is an offline-first, cloud-synchronized personal finance tracking app built for **iOS**, **Android**, and the **Web**. Powered by Gemini AI, it automatically extracts details from raw SMS texts, handles full-bleed receipts scanner parsing, and offers smart budgetary guidelines to keep your finances optimized.

## ✨ Key Features

*   **⚡ AI Bill Scanner**: Take a picture or upload any physical bill receipt, and Gemini AI automatically extracts the transaction amount, merchant name, line items, and category instantly.
*   **💬 FinTrack AI Chatbot**: A fully contextual financial chat assistant that has secure access to your transactional data. Ask for monthly breakdowns, budget recommendations, or query specific dates.
*   **📩 Intelligent SMS Auto-fill**: Paste standard banking transactional SMS texts and watch the app auto-populate the exact decimal amounts, merchants, and dates in seconds.
*   **📱 Safe-Area Responsive UI**: Styled full-bleed with custom safe area supports (`env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`) so headers and menus render flawlessly on Dynamic Islands, notches, and home indicator curves.
*   **☁️ Real-time Cloud Sync**: Real-time Firebase Firestore synchronization ensuring seamless multi-device compatibility, combined with offline storage so you can track expenses without internet.
*   **🔒 Local Security**: Lock/unlock your app with a local 4-digit PIN for maximum data privacy.
*   **🌙 Universal Dark Mode**: harmonious theme switching that respects system dark/light preferences.

---

## 🛠️ Tech Stack & Architecture

```mermaid
graph TD
    A[Vite + React Frontend] -->|Capacitor Core| B[iOS App Swift / WKWebView]
    A -->|Capacitor Core| C[Android App Java / WebView]
    A -->|Google GenAI SDK| D[Gemini 3.5 Flash]
    A -->|Firebase SDK| E[Cloud Firestore]
    A -->|LocalStorage| F[Offline Cache]
```

*   **Frontend Library:** React (v19)
*   **Compiler & Bundler:** Vite (v6)
*   **Cross-Platform Integration:** Ionic Capacitor (v8)
*   **Aesthetics & Style:** Tailwind CSS (v4)
*   **AI Engine:** Google Gemini SDK (`gemini-3-flash-preview`)
*   **Database & Auth:** Firebase Firestore & Client-Side Cache
*   **Icons:** Lucide React

---

## 🚀 Running Locally (Web)

### Prerequisites
- [Node.js](https://nodejs.org) (v18 or higher)
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

### Step-by-Step Installation
1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/your-username/fintrack-ai.git
    cd fintrack-ai
    ```
2.  **Install Dependencies**:
    ```bash
    npm install
    ```
3.  **Configure API Keys**:
    Create a `.env` file in the root directory:
    ```env
    VITE_GEMINI_API_KEY=your_gemini_api_key_here
    ```
4.  **Launch Dev Server**:
    ```bash
    npm run dev
    ```
    Open `http://localhost:3000` to interact with your application.

---

## 📱 Mobile Platform Builds (iOS & Android)

This repository is pre-configured with **Ionic Capacitor** to compile native mobile assets.

### 🍎 iOS Setup (Xcode)
1. Build the production assets:
   ```bash
   npm run build
   ```
2. Add or sync the iOS project configuration:
   ```bash
   npx cap add ios    # Only needed if starting fresh
   npx cap sync ios
   ```
3. Open the workspace in **Xcode**:
   ```bash
   npx cap open ios
   ```
4. In Xcode, choose your target simulator or connected iOS device and press **Cmd + R** to compile and run.

### 🤖 Android Setup (Android Studio)
1. Build the production assets:
   ```bash
   npm run build
   ```
2. Add or sync the Android project configuration:
   ```bash
   npx cap add android
   npx cap sync android
   ```
3. Open the project in **Android Studio**:
   ```bash
   npx cap open android
   ```
4. To build a local Debug APK via command-line, navigate to the `android` folder and run:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   The compiled APK will be located at:  
   `android/app/build/outputs/apk/debug/app-debug.apk`

---

## 📐 Safe-Area UI Support details

FinTrack AI is built with modern smartphone displays in mind. Our layout uses advanced CSS variables to prevent hardware features from clipping the screen:
- **Sticky Headers:** `padding-top: env(safe-area-inset-top)` prevents status bar overlap.
- **Floating Bottom Menus:** `padding-bottom: env(safe-area-inset-bottom)` pushes navigations beautifully above bottom home indicator bars.
- **Form Drawer & Overlays:** The AI chatbot and bill scan sheets adjust dynamically to ensure active UI buttons remain fully clickable.

---

## 📄 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
# Fintrack-Ai
