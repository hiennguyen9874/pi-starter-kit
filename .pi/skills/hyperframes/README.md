# HyperFrames skills

Sao chép từ https://github.com/heygen-com/hyperframes (commit `4446d438493ee436df490c896637fcee50329922`, Apache 2.0).
Dùng với `pi-profile video/hyperframes`.

Cập nhật (chạy trong thư mục tạm, rồi chép đè các thư mục skill vào đây):

```bash
npx skills add heygen-com/hyperframes -a pi --copy -y \
  --skill hyperframes hyperframes-cli hyperframes-registry media-use reverse-any-video style-sampling
# kết quả nằm trong .agents/skills/
```

Giữ các thư mục skill nằm cạnh nhau vì chúng tham chiếu nhau bằng đường dẫn tương đối.
