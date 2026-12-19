# ☀️ AquaBiijli (SolarGeyser)
**Smart Rooftop Solar Water-Heater & Electric Geyser Optimizer for Indian Winters**

> Built for **WeMakeDevs × AWS Winter Hacks (Bharat Builds Tour 2026)**

---

## ❄️ The Problem
During North Indian winters, foggy and cloudy mornings cause rooftop solar water heaters to fail silently. Households end up running electric geysers for 30–45 minutes by guesswork—making geysers the **#1 electricity bill spike** in winter homes.

## 💡 The Solution
**AquaBiijli** is a 100% software-based, hardware-free web application that predicts tomorrow morning's solar tank water temperature using live **Open-Meteo solar radiation (GHI)** forecasts and thermal physics—and tells you the **exact minimum minutes** to run your electric geyser.

### Key Features
* **Real-Time Weather & Geocoding:** Fetches city-level hourly solar radiation (GHI) and overnight minimum ambient temperatures via Open-Meteo APIs (no physical rooftop sensors required).
* **Physics-Based Thermal Engine:** Models solar energy gain ($Q = m c \Delta T$), overnight tank heat loss, and incoming tap-water temperature.
* **Exact Geyser Runtime & Cost Estimator:** Calculates the exact backup minutes needed to hit your target bathing temperature, along with daily/monthly ₹ and kWh savings.
* **Sunny / Cloudy / Foggy Scenario Simulator:** Instantly compare how fog or cloud cover impacts tomorrow's tank temperature and backup cost.
* **Uncertainty & Sensitivity Analysis:** Provides a realistic prediction range (GHI ±20%, ambient temp ±2°C).
* **Proactive Morning/Night Alerts:** Automated AWS EventBridge + SNS notifications so you don't have to open the app at 6 AM.

---

## 🏗️ AWS Architecture

![AquaBiijli AWS Architecture](docs/architecture.png)

### AWS Services Used
| Service | Purpose |
| :--- | :--- |
| **AWS Amplify** | Hosts the mobile-first React + Vite web dashboard |
| **Amazon API Gateway** | Exposes REST endpoints (`/profile`, `/forecast`) with CORS enabled |
| **AWS Lambda (Python)** | Runs Open-Meteo fetching, thermal physics, scenario simulation, and uncertainty math |
| **AWS SAM CLI** | Serverless packaging, local testing, and deployment (`template.yaml`) |
| **Amazon DynamoDB** | Stores household tank profiles and savings logs |
| **Amazon EventBridge** | Triggers scheduled morning/night forecast checks |
| **Amazon SNS** | Sends proactive email/SMS geyser runtime alerts |
| **Amazon CloudWatch** | Monitoring, logs, and API debugging |

---

## 🔗 Live Demo & Video
* **Live App (AWS Amplify):** `[Coming Soon — Add Amplify URL]`
* **Demo Video (< 3 mins):** `[Coming Soon — Add YouTube/Loom Link]`

---

## 📂 Project Structure
```text
AquaBiijli/
├── backend/lambda/          # Python thermal engine, Open-Meteo client, SAM template & unit tests
├── frontend/                # React + Vite mobile-first dashboard (AWS Amplify)
└── docs/                    # API contract, architecture diagram & demo script
