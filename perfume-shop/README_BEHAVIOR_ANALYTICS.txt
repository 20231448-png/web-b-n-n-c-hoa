HUONG DAN CAP NHAT THEO DOI HANH VI - PERFUME SHOP

1. Giai nen thu muc perfume-shop tu file ZIP nay de thay the/bo sung vao project hien tai.
2. Sao luu database perfume_shop truoc khi cap nhat.
3. Mo phpMyAdmin tai http://localhost/phpmyadmin, chon database perfume_shop.
4. Chon Import va import file:
   src/main/resources/db/behavior_analytics_upgrade.sql
   Script nay mo rong user_behavior_events de luu ca khach vang lai.
5. Kiem tra application.properties dang dung MySQL localhost:3307.
6. Chay lai run.bat hoac mvn spring-boot:run.
7. Dang nhap tai khoan ADMIN, vao Quan tri > Hanh vi khach hang hoac mo:
   http://localhost:8080/admin/analytics

CAC HANH VI DUOC GHI NHAN
- PAGE_VIEW: mo trang website
- VIEW_PRODUCT: xem chi tiet san pham
- SEARCH: tim kiem san pham
- FILTER: loc/sap xep danh sach
- CHAT_INTERACTION: gui tin nhan den chatbot
- ADD_TO_CART: them vao gio hang
- REMOVE_FROM_CART: xoa khoi gio hang
- PURCHASE: tao don hang thanh cong
- ADD_TO_WISHLIST / CLICK_RECOMMENDATION: cac su kien da co san trong he thong

Khach vang lai duoc nhan dien bang session trinh duyet, khong phai danh tinh ca nhan.
Trang thong ke hien thi du lieu that trong MySQL. Sau khi cap nhat, so lieu chi bat dau
co y nghia tu thoi diem he thong bat dau ghi nhan; du lieu cu khong the tu dong hoi to.
