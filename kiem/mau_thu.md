---
title: Mẫu thử đủ thành phần
tags: [markdown, tiếng Việt]
---

# Báo cáo khảo sát thiết bị quý 4

Tài liệu này gom **mọi thành phần** của Markdown để thử cách hiển thị: chữ *nghiêng*, ~~gạch bỏ~~, `mã trong dòng`, <u>gạch chân</u>, <mark>tô nền</mark>, <span style="color:#c0392b">chữ đỏ</span>, phím <kbd>Ctrl</kbd>+<kbd>S</kbd> và [liên kết](https://duytung.vn "Trang tác giả").
Dòng này xuống hàng trong tệp nhưng vẫn thuộc cùng một đoạn. Giá từ $5 đến $10 không phải công thức, còn $E = mc^2$ thì có.[^1]

## Danh sách

* Mục dùng dấu sao
* Mục có ten_bien_dai và 2 * 3 = 6
  * Cấp hai
    1. Cấp ba, một
    2. Cấp ba, hai

3. Bắt đầu từ ba
4. Tiếp theo

- [x] Đọc tệp thật
- [ ] Sửa giao diện
- [ ] Đóng gói

## Bảng

| Thiết bị | Số lượng | Đơn giá |
| :--- | :---: | ---: |
| Máy ảnh | 12 | 45.000.000 |
| Ống kính `35mm` | 8 | 21.500.000 |
| **Tổng** | 20 | 712.000.000 |

## Mã và sơ đồ

```python
def tinh_tong(ds: list[int]) -> int:
    """Cộng dồn."""
    return sum(x for x in ds if x > 0)  # bỏ số âm
```

```mermaid
flowchart LR
  A[Mở tệp] --> B{Đã sửa?}
  B -->|Có| C[Lưu]
  B -->|Không| D[Đóng]
```

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

> [!WARNING]
> Sao lưu trước khi ghi đè.

> Trích dẫn thường,
> hai dòng.

### Ảnh và HTML

![Ảnh mẫu](images/mau.png)

<p align="center"><b>Dòng HTML canh giữa</b></p>

***

[^1]: Chú thích cuối trang.
