# Tich hop Groq AI cho Perfume House

## Phien ban

- Java 17, Spring Boot 3.2, Maven
- XAMPP MariaDB/MySQL: `localhost:3307`
- Database: `perfume_shop`
- Groq Chat Completions API

## Cai dat

1. Giai nen thu muc `perfume-shop` vao vi tri lam viec.
2. Mo XAMPP, bat MySQL. Kiem tra MySQL dang nghe cong `3307`.
3. Trong phpMyAdmin, chon database `perfume_shop` va import file SQL cua ban neu chua import.
4. Kiem tra `src/main/resources/application.properties`: datasource mac dinh dang la `localhost:3307/perfume_shop`, user `root`, password rong. Neu may ban khac cau hinh, sua lai cho dung.
5. Tao API key tai <https://console.groq.com/keys>. Khong dan key vao JavaScript, HTML, GitHub hoac file application.properties.
6. Mo PowerShell tai thu muc project va chay:

```powershell
$env:GROQ_API_KEY="<YOUR_GROQ_API_KEY>"
$env:GROQ_MODEL="openai/gpt-oss-20b"
.\run.bat
```

Neu ban chay Maven truc tiep:

```powershell
$env:GROQ_API_KEY="<YOUR_GROQ_API_KEY>"
mvn spring-boot:run
```

1. Mo `http://localhost:8080`, bam bieu tuong hoa de mo chatbot.

## Chuc nang

- Chatbot doc san pham tu bang `products`, `brands` va thong tin ton kho.
- AI Groq tu van dua tren du lieu san pham truy van duoc.
- Giao dien hien thi cac san pham tim thay va nut `Yeu cau mua`.
- Khach gui ho ten, so dien thoai, dia chi, so luong va ghi chu.
- Yeu cau duoc luu vao bang `chatbot_order_requests` voi trang thai `PENDING`.
- Quan tri vien xem va cap nhat trang thai tai `/admin/chatbot-orders`.
- Day la yeu cau mua hang de nhan vien lien he xac nhan, khong tu dong tao don da xac nhan va khong tru ton kho.

## Database moi

Voi `spring.jpa.hibernate.ddl-auto=update`, Hibernate se tao bang `chatbot_order_requests` khi ung dung khoi dong. Neu muon tao bang thu cong, chay file `src/main/resources/db/chatbot_groq_upgrade.sql` trong database `perfume_shop`.

## Kiem tra nhanh

- Neu chatbot hien `[Chế độ dự phòng]`, ung dung chua nhan duoc `GROQ_API_KEY`.
- Neu loi ket noi MySQL, kiem tra MySQL port `3307`, ten database, username va password.
- Neu loi Groq 401, tao lai API key va set lai bien moi truong.
- Neu loi model 400/404, kiem tra model con duoc Groq ho tro trong Groq Console va cap nhat `GROQ_MODEL`.

## Bao mat va han che

- API key chi nam o bien moi truong tren may chay Spring Boot.
- Chatbot khong duoc quyen tu sua database bang cau lenh SQL do AI sinh ra.
- Gia va ton kho khi tao yeu cau mua hang duoc doc lai tu MySQL, khong tin gia do AI tu tao.
- Trang `/admin/chatbot-orders` chi danh cho tai khoan co role ADMIN.
