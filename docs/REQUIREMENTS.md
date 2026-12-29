# Software Requirements Specification (SRS)

**Project:** Mini Delivery Management System (MDMS)

**Version:** 2.0

**Role:** Lead Business Analyst

---

## 1. Introduction

### 1.1 Purpose

This document specifies the complete functional, non-functional, and structural requirements for the **Mini Delivery Management System (MDMS)**. It serves as the single source of truth for the development team, QA engineers, and system stakeholders to build a streamlined, barcode-driven local logistics ecosystem.

### 1.2 Scope

The MDMS is a lightweight, mobile-responsive web platform designed for small-to-medium logistics operations handling rapid point-A to point-B deliveries. The scope focuses strictly on:

- Automated batch order ingestion via spreadsheets (Excel/CSV).
- Dynamic barcode generation and native-camera scanning for frictionless status updates.
- Rider lifecycle monitoring and public customer package tracking.

It explicitly excludes complex multi-hub warehouse sorting and cross-docking.

### 1.3 Definitions & Acronyms

- **MDMS:** Mini Delivery Management System.
- **Rider:** The field courier responsible for picking up and delivering packages.
- **Dispatcher / Admin:** Back-office staff managing order files, overriding assignments, and tracking overall system health.
- **Batch Ingestion:** Bulk processing of data records from an external file into the system database simultaneously.
- **Tracking ID:** A unique alphanumeric identifier exposed to end-consumers for delivery updates.

---

## 2. Overall Description

### 2.1 Product Perspective

The system operates as a standalone web application featuring an optimized desktop dashboard for administrators and a high-visibility, mobile-first responsive frontend for riders and customers. It leverages native device Web APIs to handle barcode scanning directly through mobile browsers, eliminating the need for expensive, proprietary hardware scanning devices.

### 2.2 User Classes and Characteristics

| User Class             | Description                                                | Core Operational Needs                                                                                                       |
| ---------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Admin / Dispatcher** | Internal back-office staff orchestrating daily operations. | High-level operational dashboards, bulk Excel upload utilities, manual rider overrides, and systemic item history lookups.   |
| **Delivery Rider**     | Couriers operating actively on-the-field.                  | Mobile-optimized, low-friction interfaces, single-tap camera scanners for quick status shifting, and clear target addresses. |
| **Customer**           | Public recipients or shippers of packages.                 | Lightweight web interface requiring zero account sign-up to query live package positions and timestamps.                     |

### 2.3 Operating Environment

- **Backend:** Node.js or Python utilizing a secure, lightweight RESTful API architecture.
- **Admin Frontend:** React.js optimized for widescreen desktop interaction.
- **Rider & Customer Frontend:** Responsive Progressive Web App (PWA) incorporating the HTML5 Camera/Scanner API.
- **Database Engine:** PostgreSQL to guarantee ACID compliance for high-velocity state changes.

---

## 3. System Features & Functional Requirements

### 3.1 Order Ingestion & Batch Management Module

- **FR-1.1 (Manual Ingestion):** The system shall allow Admins to manually input individual order entries mapping out Sender Details, Recipient Details, Item Type, and Delivery Notes.
- **FR-1.2 (Excel Batch Ingestion):** The system shall accept an uploaded `.xlsx` or `.csv` spreadsheet containing up to 1,000 orders simultaneously. The system must structurally validate postal information and contact numbers prior to persistence.
- **FR-1.3 (Automated Tokenization):** Upon successful record parsing, the system shall auto-generate a cryptographically unique alphanumeric Tracking ID and create an identical standard linear/2D barcode graphic for each package.

#### 3.1.1 Documented Package State Transitions

The system must strictly govern operations using the following formal package lifecycle states:

```
[ Manifested ] ──> [ Pending Pickup ] ──> [ In Transit ] ──> [ Out for Delivery ] ──> [ Delivered ]
                          │                       │                      │
                          └──> [ Not Picked Up ]  └─────────> [ Delivery Failed ] <┘

```

- **Manifested:** Order data successfully injected or imported. Physical package has not yet entered system possession.
- **Pending Pickup:** Order paired with a target field rider, who is actively navigating to collect the parcel from the sender.
- **Not Picked Up:** Pickup attempt officially logged as unsuccessful (e.g., sender unavailable, parcel unready). Item flags automatically for dispatch reschedule.
- **In Transit:** Rider has successfully reached the pickup point, scanned the package barcode, and collected the physical item.
- **Out for Delivery:** Package has entered the localized final-mile distribution territory closest to destination boundaries.
- **Delivered:** Package successfully signed over to recipient. Requires closing barcode validation scan and customer digital acknowledgement signature.
- **Delivery Failed:** Dropoff attempted but structurally compromised (e.g., incorrect physical address, customer missing). Item returns to regional storage.

### 3.2 Rider Assignment Module

- **FR-2.1 (Queue Presentation):** The Admin dashboard must expose an unassigned orders queue updated in near real-time.
- **FR-2.2 (Manual Dispatch Control):** Admins must be able to assign single or selected batch items to a courier via clear drag-and-drop actions or searchable context dropdown menus.
- **FR-2.3 (Immediate Notification):** The system shall dispatch a payload push notification or webhook SMS via external integration immediately upon assignment to the targeted Rider's mobile terminal.

### 3.3 Barcode Tracking & Status Updates Module

- **FR-3.1 (Scan to Update State):** When a Rider points their mobile camera at an item barcode while in a `Pending Pickup` state, the application shall immediately change that item's status to `In Transit` upon visual registration, bypassing manual data form entries.
- **FR-3.2 (Scan to Complete):** To transition an item state to `Delivered`, the application shall explicitly require a barcode scan, appended alongside a signature capture or an on-site confirmation photograph.
- **FR-3.3 (Barcode Information Lookup):** Scanning a physical barcode within the Admin dashboard or Rider interface must immediately present the item’s complete dataset, including:
- Current Core Status & Timestamped History Log.
- Full Sender and Recipient Address Details.
- Assigned Rider ID and Identity Metrics.

- **FR-3.4 (Public Tracking View):** Customers inputting a valid Tracking ID onto the unauthenticated landing webpage must be shown an item status tracker detailing phase state and assigned rider identity.

---

## 4. System Structure & Architecture

### 4.1 Logical Data Model

The underlying relational database schema utilizes constraints and relational integrity mapping rules to process structural states securely.

#### 4.1.1 `users` Table

| Field Name        | Data Type    | Constraints      | Description                  |
| ----------------- | ------------ | ---------------- | ---------------------------- |
| **id**            | UUID         | PRIMARY KEY      | Unique internal identifier   |
| **email**         | VARCHAR(255) | UNIQUE, NOT NULL | Authentication identity      |
| **password_hash** | VARCHAR(255) | NOT NULL         | Hashed credential storage    |
| **role**          | VARCHAR(50)  | NOT NULL         | 'ADMIN', 'RIDER', 'CUSTOMER' |
| **created_at**    | TIMESTAMP    | NOT NULL         | Record genesis timestamp     |

#### 4.1.2 `riders` Table

| Field Name         | Data Type   | Constraints | Description                    |
| ------------------ | ----------- | ----------- | ------------------------------ |
| **id**             | UUID        | PRIMARY KEY | Unique internal identifier     |
| **user_id**        | UUID        | FOREIGN KEY | References `users(id)`         |
| **vehicle_type**   | VARCHAR(50) | NOT NULL    | e.g., 'BIKE', 'CAR', 'VAN'     |
| **current_status** | VARCHAR(50) | NOT NULL    | 'AVAILABLE', 'BUSY', 'OFFLINE' |

#### 4.1.3 `orders` Table

| Field Name            | Data Type    | Constraints      | Description                       |
| --------------------- | ------------ | ---------------- | --------------------------------- |
| **id**                | UUID         | PRIMARY KEY      | Unique system record identifier   |
| **tracking_id**       | VARCHAR(100) | UNIQUE, NOT NULL | Public alphanumeric sequence      |
| **barcode_data**      | TEXT         | NOT NULL         | String structural payload         |
| **current_status**    | VARCHAR(50)  | NOT NULL         | e.g., 'MANIFESTED', 'IN_TRANSIT'  |
| **rider_id**          | UUID         | FOREIGN KEY      | NULLABLE, references `riders(id)` |
| **sender_name**       | VARCHAR(255) | NOT NULL         | Name of shipper                   |
| **sender_address**    | TEXT         | NOT NULL         | Collection origin point           |
| **recipient_name**    | VARCHAR(255) | NOT NULL         | Name of destination consignee     |
| **recipient_address** | TEXT         | NOT NULL         | Package delivery endpoint         |
| **package_details**   | TEXT         | NULLABLE         | Dimensions or handling terms      |
| **created_at**        | TIMESTAMP    | NOT NULL         | Creation timestamp                |
| **updated_at**        | TIMESTAMP    | NOT NULL         | Last modifications timestamp      |

#### 4.1.4 `status_logs` Table

| Field Name         | Data Type    | Constraints | Description                   |
| ------------------ | ------------ | ----------- | ----------------------------- |
| **id**             | UUID         | PRIMARY KEY | Audit row identifier          |
| **order_id**       | UUID         | FOREIGN KEY | References `orders(id)`       |
| **status_changed** | VARCHAR(50)  | NOT NULL    | The target state entered      |
| **triggered_by**   | UUID         | FOREIGN KEY | Actor, references `users(id)` |
| **timestamp**      | TIMESTAMP    | NOT NULL    | Point of action verification  |
| **remarks**        | TEXT         | NULLABLE    | Failure logs or notes         |
| **signature_url**  | VARCHAR(512) | NULLABLE    | Proof of delivery signature   |

---

### 4.2 Object-Oriented Class Diagram

The following object model shows the design for classes within the system, including core properties, data operations, and interactions:

```mermaid
classDiagram
    class User {
        +UUID id
        +String email
        +String passwordHash
        +String role
        +login() Boolean
        +logout() Boolean
    }

    class Admin {
        +String employeeId
        +uploadBatchFile(file: File) Boolean
        +assignRider(orderId: UUID, riderId: UUID) Boolean
    }

    class Rider {
        +UUID riderId
        +String vehicleType
        +String currentStatus
        +updateAvailability(status: String) Boolean
    }

    class Order {
        +UUID id
        +String trackingId
        +String barcodeData
        +String currentStatus
        +String senderName
        +String senderAddress
        +String recipientName
        +String recipientAddress
        +updateStatus(newStatus: String, userId: UUID) Boolean
        +generateBarcode() String
    }

    class BatchProcessor {
        +File uploadedFile
        +validateSchema() Boolean
        +parseOrders() List~Order~
    }

    class BarcodeScanner {
        +Object cameraStream
        +initializeCapture() Boolean
        +decodePayload(imageBlob: Blob) String
    }

    class StatusLog {
        +UUID id
        +String statusChanged
        +DateTime timestamp
        +String remarks
        +String signatureUrl
        +createLogEntry() Boolean
    }

    User <|-- Admin : Inherits
    User <|-- Rider : Inherits
    Admin --> BatchProcessor : Invokes
    BatchProcessor --> Order : Creates Multiples
    Rider --> BarcodeScanner : Utilizes
    BarcodeScanner --> Order : Scans & Mutates
    Order "1" *-- "many" StatusLog : Tracks History
    Rider "1" -- "many" Order : Assigned To

```

---

## 5. External Interface Requirements

### 5.1 User Interfaces

- **Admin Dashboard Platform:** Modular web interface structured with clear, scannable data grids. Features a bold, top-level "Upload Excel Document" interaction module and a global search utility optimized for instant tracking entry.
- **Rider Mobile Interface:** Minimalist UI with oversized tap targets to enhance outdoor readability and facilitate quick, single-handed execution. The application maintains a persistent, floating "Scan Camera" command button in the primary navigation view.

### 5.2 Hardware & Software System Interfaces

- **Maps API Framework:** Integration with external spatial libraries (Google Maps or OpenStreetMap) to execute distance matrix computations and render lightweight static path previews.
- **Notification Telephony Gateway:** Connectivity with communications infrastructure APIs (such as Twilio) to automatically send SMS textual status alerts to public recipients.
- **Native Camera Capture System:** Secure integration with system browser permissions across iOS and Android systems using HTML5 APIs, configured to read Code 128 linear structures and QR matrix variations.

---

## 6. Non-Functional Requirements

### 6.1 Security Architecture

- **Authentication Framework:** Administrative portals enforce mandatory Multi-Factor Authentication (MFA) protocols; courier active browser processes use secure, cryptographically signed JSON Web Tokens (JWT).
- **Cryptographic Protocols:** Data packages moving across standard networks are secured via TLS 1.3 encryption configurations. Confidential client contact entries and physical address lines must be obfuscated using rest-state database storage encryption.
- **Input Sanitization Filters:** Ingestion APIs must isolate and validate incoming multi-row spreadsheet documents to stop injection attacks or malicious macros within formula entries.

### 6.2 System Performance & Scalability

- **Permitted API Latency:** Core endpoint operational responses evaluating barcode lookups or scanning state updates must run under 200ms when processing standard operational base loads.
- **Concurrence Thresholds:** The database engine and application tiers must support up to 100 field riders submitting coordinate packets and barcode transaction streams simultaneously without experiencing latency drops.
- **Batch File Processing Capacity:** The import system must complete the validation, parsing, and storage of bulk Excel uploads containing up to 1,000 unique records within 5 seconds without timing out.

### 6.3 System Availability Metrics

- The deployment architecture must maintain a service level availability target of 99.9% uptime throughout standard operational hours (06:00 to 22:00 local time).
