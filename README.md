KYC-Project: Automated Identity Verification System

Overview
KYC-Project is a robust, full-stack web application designed to streamline and automate the Know Your Customer (KYC) onboarding process. By integrating EasyOCR for sophisticated optical character recognition and the MERN (MongoDB, Express.js, React, Node.js) stack, this project eliminates manual data entry, reduces human error, and accelerates verification workflows for businesses.

Key Features
Automated Document Scanning: Leveraging EasyOCR to extract critical data fields (Name, DOB, ID Number) directly from uploaded government-issued documents.

Real-time Data Validation: Seamlessly cross-references extracted information against database records.

Secure Storage: Encrypted management of user data using MongoDB, ensuring compliance and data integrity.

Intuitive Dashboard: A clean, responsive React-based interface for administrators to view, approve, or reject KYC applications.

Scalable API Architecture: RESTful endpoints built with Node.js/Express to handle concurrent document processing requests efficiently.

Technology Stack:

Frontend React, Tailwind CSS, Axios
Backend Node.js, Express.js
Database MongoDB, Mongoose 
OCR EngineEasyOCR (Python-based service)
AuthenticationJSON Web Tokens (JWT)

Installation & Setup
Prerequisites
Node.js (v18+)

MongoDB Instance

Python 3.9+ (required for the OCR service)

pip and npm

Steps
Clone the repository:
git clone https://github.com/yourusername/KYC-Project.git
cd KYC-Project

Backend Setup:
cd server
npm install
# Create a .env file with your MONGO_URI and PORT
node server.js

OCR Service Setup:
cd ocr-service
pip install -r requirements.txt
python app.py

System Architecture
The system employs a micro-service approach where the MERN backend handles application state, while a dedicated Python service handles the heavy lifting of image processing and text recognition.

Usage Workflow
User Upload: An end-user uploads a picture of their ID document via the React client.

Processing: The MERN backend forwards the image to the OCR service.

Extraction: EasyOCR analyzes the document and returns a JSON payload containing the text.

Verification: The backend matches the fields against input forms and stores the status in MongoDB.

Review: Admins access the portal to finalize the verification status.



Future Roadmap
Liveness Detection: Integrate facial recognition to ensure the physical presence of the user.

Multi-language Support: Expand EasyOCR language packs to support non-English identity documents.

Blockchain Integration: Add immutable logging of verification results.
