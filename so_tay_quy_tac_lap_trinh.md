# SỔ TAY QUY TẮC & TRỤ CỘT LẬP TRÌNH THỰC CHIẾN

---

## Lời mở đầu: Từ "viết cho chạy được" đến "viết để sống sót cùng thời gian"

Trong lập trình, khoảnh khắc khiến ai cũng thấy phấn khích nhất thường là lúc đoạn code đầu tiên biên dịch thành công, giao diện hiện lên đủ chức năng, hoặc hệ thống chạy đúng theo kịch bản mong muốn. Nhưng đi xa hơn một chút — từ bài tập nhỏ sang đồ án lớn, từ làm một mình sang làm việc nhóm, từ bản chạy thử sang môi trường thật — bạn sẽ nhận ra một sự thật: **viết ra một đoạn code chạy được chỉ mới là bước đầu; giữ cho code dễ hiểu, dễ sửa, đúng dữ liệu và an toàn khi mọi thứ thay đổi mới là phần quyết định.**

Không ai sinh ra đã tự nhiên viết được code đẹp hay thiết kế được hệ thống chuẩn mực ngay từ đầu. Mọi nguyên lý, quy tắc và trụ cột kỹ thuật trong tài liệu này đều sinh ra từ những bài học xương máu của người đi trước: những lần sửa một dòng code làm sập cả luồng xử lý, những bug kéo dài hàng giờ chỉ vì thiếu log hoặc kiểm tra dữ liệu, hay những lần mất công sức vì làm việc nhóm thiếu quy ước rõ ràng.

Tài liệu này được tổng hợp không phải để tạo thêm áp lực hay bắt bạn học thuộc lòng những khái niệm khô khan, mà để làm **tấm bản đồ thực hành** đồng hành cùng bạn. Mỗi lần đọc lại, đối chiếu với chính đoạn code mình đang viết và rút ra một kinh nghiệm nhỏ, bạn đang tự xây nền móng vững chắc cho nghề làm phần mềm của mình — và cũng đang tạo ra giá trị thật để chia sẻ lại cho những người đi sau.

---

## Phần 1: Các tầng nguyên lý & quy tắc thiết kế code (từ dễ đến khó)

Để dễ nắm và áp dụng đúng chỗ, các quy tắc thiết kế phần mềm được chia thành **5 tầng từ dễ đến khó** — đi từ cách viết một dòng lệnh sạch đến cách tổ chức toàn bộ hệ thống phân tán.

### Tầng 1: Viết code sạch & dễ đọc (Áp dụng hằng ngày)

* **KISS (*Keep It Simple, Stupid*):** Chọn cách giải quyết rõ ràng, trực diện nhất có thể; tránh "khoe kỹ thuật" bằng các đoạn code lắt léo khó đọc hay lồng ghép điều kiện quá sâu.
* **YAGNI (*You Aren't Gonna Need It*):** Chỉ xây dựng những gì bài toán hiện tại thực sự yêu cầu; không viết sẵn tầng trừu tượng, cấu hình hay tính năng "phòng hờ tương lai" khi chưa có căn cứ rõ ràng.
* **Boy Scout Rule:** Mỗi lần chạm vào một file/hàm để sửa lỗi hoặc thêm tính năng, hãy dọn dẹp nhẹ những chỗ rối mắt xung quanh (đặt lại tên biến mơ hồ, xóa code chết, tách đoạn dài) nếu không làm lệch hành vi cũ.
* **Đặt tên rõ ý & giữ phạm vi gọn:** Tên biến, hàm, class, bảng dữ liệu phải phản ánh đúng bản chất hoặc hành động trong miền nghiệp vụ; tránh "magic number" hay tên chung chung mơ hồ.

### Tầng 2: Xử lý lặp lại & cấu trúc hàm/module

* **DRY (*Don't Repeat Yourself*) có chọn lọc:** Tránh copy-paste cùng một quy tắc nghiệp vụ ra nhiều nơi, nhưng chỉ gộp code khi chúng thật sự cùng chung **bản chất nghiệp vụ** và **nguồn chân lý**. Nếu hai đoạn chỉ "trông giống nhau" về cú pháp nhưng khác nghiệp vụ thì nên giữ tách biệt (thà lặp lại một chút còn hơn trừu tượng hóa sai).
* **Rule of Three:** Thấy logic lặp lại đến lần thứ 3 mới cân nhắc tách thành hàm/module dùng chung.
* **Tell, Don't Ask:** Ra lệnh cho đối tượng tự thực hiện hành động trên dữ liệu của chính nó thay vì kéo dữ liệu ra ngoài rồi tự xử lý điều kiện bên ngoài.
* **Law of Demeter:** Hạn chế chuỗi gọi xuyên sâu kiểu `a.getB().getC().doX()`, giảm sự phụ thuộc vào cấu trúc nội bộ của các đối tượng khác.

### Tầng 3: Thiết kế hướng đối tượng (SOLID) & ranh giới lớp

SOLID không kém quan trọng mà nằm ở tầng thiết kế lớp vì nó phát huy hiệu quả rõ nhất khi dự án lớn lên, có nhiều người cùng sửa và cần mở rộng mà không làm vỡ cấu trúc cũ.

* **SRP (*Single Responsibility Principle*):** Mỗi class/module chỉ nên có một lý do chính để thay đổi.
* **OCP (*Open/Closed Principle*):** Khi thêm biến thể hoặc tính năng mới, ưu tiên mở rộng qua abstraction/composition thay vì sửa đi sửa lại các nhánh điều kiện cũ đang chạy ổn. Chỉ tạo abstraction khi có từ 2–3 biến thể trở lên hoặc có nhu cầu mở rộng rõ rệt để tránh over-engineering.
* **LSP (*Liskov Substitution Principle*):** Class con phải thay thế được class cha mà không làm sai lệch hành vi kỳ vọng hay ném lỗi bất ngờ trái với hợp đồng của lớp cha.
* **ISP (*Interface Segregation Principle*):** Chia interface lớn thành các interface nhỏ, chuyên biệt; không ép class implement những phương thức nó không dùng.
* **DIP (*Dependency Inversion Principle*):** Module cấp cao và cấp thấp nên phụ thuộc vào abstraction thay vì class cụ thể để dễ thay thế implementation và viết kiểm thử.

### Tầng 4: Tách tầng & kiến trúc ứng dụng

* **Separation of Concerns (SoC):** Tách biệt rạch ròi các mối quan tâm như giao diện, nghiệp vụ, truy cập dữ liệu, xác thực và kiểm thử.
* **High Cohesion, Low Coupling:** Bên trong một module gắn kết chặt theo cùng mục tiêu; giữa các module ít phụ thuộc lẫn nhau.
* **Composition over Inheritance:** Ưu tiên lắp ghép các thành phần nhỏ linh hoạt hơn là chuỗi kế thừa sâu và cứng nhắc.
* **GRASP:** Gán trách nhiệm hợp lý cho các class/object khi thiết kế mô hình miền nghiệp vụ (như *Information Expert*, *Creator*, *Controller*).

### Tầng 5: Dữ liệu, hệ thống lớn & phân tán

* **ACID & Chuẩn hóa dữ liệu (1NF, 2NF, 3NF):** Thiết kế schema rõ ràng, ràng buộc toàn vẹn chặt chẽ ngay ở tầng cơ sở dữ liệu; dùng transaction cho các thao tác nhiều bước cần tính nguyên tử (*all-or-nothing*).
* **12-Factor App:** Quy tắc xây dựng ứng dụng hiện đại dễ triển khai, cấu hình tách biệt môi trường, tiến trình không lưu trạng thái cục bộ.
* **CAP Theorem & BASE:** Đánh đổi giữa tính nhất quán (*Consistency*), tính sẵn sàng (*Availability*) và khả năng chịu phân mảnh mạng (*Partition Tolerance*) trong hệ thống phân tán.
* **Conway's Law:** Kiến trúc hệ thống có xu hướng phản chiếu cấu trúc giao tiếp của đội ngũ phát triển nó.

---

## Phần 2: 4 trụ cột chính trong lập trình thực tế

Nguyên lý thiết kế giúp code sạch và dễ mở rộng, nhưng **4 trụ cột dưới đây** mới quyết định phần mềm có chạy ổn, an toàn, đúng dữ liệu và hợp tác mượt ngoài đời thật hay không.

### Trụ cột 1: Kiểm thử & Xác minh (Testing & Verification)

* **Tại sao quan trọng:** Code không có kiểm thử chỉ "có vẻ chạy đúng" ở lúc vừa viết xong. Khi thêm tính năng mới, sửa một hàm cũ hoặc đổi cấu trúc dữ liệu, những chỗ tưởng không liên quan rất dễ bị hỏng.
* **Các tầng kiểm thử cần biết:**
  * **Unit Test:** Kiểm tra từng hàm, phương thức hoặc logic nghiệp vụ nhỏ riêng lẻ.
  * **Integration Test:** Kiểm tra sự phối hợp giữa các thành phần thật (tầng nghiệp vụ, repository/database, API/servlet/luồng dữ liệu).
  * **End-to-End / Luồng thực tế:** Kiểm tra toàn bộ hành trình người dùng từ đầu tới cuối.
* **Lỗi thường gặp:** Chỉ test đúng kịch bản đẹp ("happy path") mà bỏ qua dữ liệu rỗng, giá trị biên, trùng mã, sai định dạng hoặc lỗi kết nối; sửa xong chỉ chạy tay 1 lần cho có; viết test bám quá chặt vào chi tiết triển khai nhỏ nên dễ gãy.
* **Cách áp dụng thực tế:** Luôn kiểm tra **trường hợp bình thường**, **trường hợp biên (edge case)** và **trường hợp lỗi**; viết test tự động cho các luồng nghiệp vụ quan trọng.

### Trụ cột 2: Tư duy Debug & Phân tích nguyên nhân gốc rễ (Debugging & Root Cause Analysis)

* **Tại sao quan trọng:** Thời gian tìm ra lý do tại sao code sai thường nhiều hơn thời gian gõ code mới. Tái hiện được lỗi, đọc đúng tín hiệu và tìm ra gốc rễ nhanh quyết định tốc độ xử lý sự cố.
* **Quy trình debug bài bản:**
  1. Tái hiện lỗi ổn định bằng thao tác hoặc dữ liệu cụ thể.
  2. Đọc log, status code, thông báo lỗi hoặc stack trace từ gốc — chú ý dòng code thuộc dự án xuất hiện đầu tiên trong chuỗi gọi.
  3. Cô lập phạm vi theo từng tầng (giao diện/request $\rightarrow$ controller/servlet/route $\rightarrow$ service/nghiệp vụ $\rightarrow$ query/database).
  4. Kiểm tra giả thuyết bằng dữ liệu thực tế thay vì đoán mò.
  5. Sửa đúng nguyên nhân gốc rễ và kiểm tra lại đúng tình huống gây lỗi ban đầu.
* **Lỗi thường gặp:** Sửa mù theo cảm tính, thêm `try-catch` nuốt lỗi cho hết báo đỏ nhưng không hiểu nguyên nhân, hoặc nhầm triệu chứng bề mặt với gốc rễ thật sự.
* **Cách áp dụng thực tế:** Không nuốt lỗi một cách im lặng; ghi log rõ ngữ cảnh thao tác và dữ liệu liên quan; lưu lại nguyên nhân của các lỗi khó để lần sau xử lý nhanh hơn.

### Trụ cột 3: Quản lý phiên bản & Làm việc nhóm (Version Control & Collaboration)

* **Tại sao quan trọng:** Lịch sử thay đổi rõ ràng giúp bạn quay lại hoặc đối chiếu khi làm hỏng code ngay cả khi làm một mình; khi làm nhóm, kỷ luật quản lý phiên bản ngăn mất code, đè code và xung đột triền miên.
* **Các thực hành cốt lõi:**
  * Chia nhánh theo tính năng / sửa lỗi / refactor, không dồn thay đổi lộn xộn lên nhánh chính đang ổn định.
  * Commit nhỏ, rõ ý, đúng phạm vi với message mô tả chính xác thay đổi.
  * Đồng bộ và rà soát file thay đổi trước khi gộp để tránh sót debug log, file rác, lệch schema hoặc đưa code chưa chạy thử lên nhánh chính.
  * Thống nhất chuẩn đặt tên, cấu trúc thư mục, cấu hình môi trường và schema cơ sở dữ liệu trong team.
* **Lỗi thường gặp:** Commit nhầm file cấu hình cá nhân, file build, mật khẩu hoặc chuỗi kết nối riêng; sửa chung file hoặc đổi cấu trúc bảng/cột mà không thống nhất trước.
* **Cách áp dụng thực tế:** Luôn rà soát danh sách file thay đổi trước khi commit/push; chốt rõ tên trường, kiểu dữ liệu và ràng buộc trước khi chia nhau code song song.

### Trụ cột 4: Bảo mật, Hiệu năng & Khả năng vận hành (Security, Performance & Observability)

* **Tại sao quan trọng:** Một ứng dụng có thể chạy mượt trên máy cá nhân với ít dữ liệu thử nghiệm nhưng vẫn sập, chậm hoặc lộ dữ liệu khi chạy thực tế hoặc có nhiều người dùng.
* **Chi tiết từng khía cạnh:**
  * **Bảo mật:** Không tin tưởng dữ liệu từ phía client; kiểm tra hợp lệ và kiểm soát xác thực/phân quyền ở phía server; dùng câu lệnh tham số hóa (*parameterized query*) thay vì nối chuỗi SQL trực tiếp; xử lý đầu vào/đầu ra an toàn; không hardcode mật khẩu, secret token hay thông tin nhạy cảm vào mã nguồn.
  * **Hiệu năng:** Tránh truy vấn lặp trong vòng lặp (như N+1 query), chỉ lấy đúng dữ liệu cần thiết, đánh index hợp lý cho các cột thường xuyên tìm kiếm/lọc/join, tránh xử lý nặng không cần thiết trên luồng chính.
  * **Khả năng vận hành & quan sát:** Tách cấu hình theo từng môi trường; ghi log rõ ràng để biết hệ thống đang chậm ở đâu, lỗi xảy ra lúc nào và vì sao khi chạy thật.
* **Lỗi thường gặp:** Chỉ ẩn nút trên giao diện mà quên kiểm tra quyền ở backend; nối chuỗi SQL trực tiếp; chạy ổn với vài bản ghi test nhưng chậm hoặc treo khi dữ liệu tăng lên.
* **Cách áp dụng thực tế:** Luôn kiểm tra đầu vào và kiểm soát quyền ở phía server cho mọi chức năng quan trọng; đo và tìm đúng điểm nghẽn trước khi tối ưu hiệu năng.

---

## Phần 3: Hướng dẫn áp dụng thực tế cho người mới

Đừng cố nhồi nhét toàn bộ quy tắc vào một buổi chiều rồi tự thấy rối. Hãy đi từng bước theo nhịp độ của chính dự án bạn đang làm:

1. **Bắt đầu từ những gì giúp bạn nhìn thấy kết quả ngay:**
   * Ưu tiên dễ đọc trước khi làm phức tạp: viết hàm ngắn, đặt tên rõ nghĩa, xử lý điều kiện mạch lạc (**KISS**, **YAGNI**) trước khi nghĩ đến các cấu trúc nâng cao.
   * Dọn dẹp nhẹ mỗi khi chạm vào code (**Boy Scout Rule**): cải thiện từng chi tiết nhỏ mỗi ngày để codebase không bị xuống cấp.

2. **Áp dụng theo "điểm đau" của bài toán:**
   * Thấy logic lặp lại nhiều lần thì rà soát bản chất nghiệp vụ để gộp hợp lý (**DRY**, *Rule of Three*), tránh gộp gượng ép.
   * Thấy thêm tính năng phải sửa quá nhiều chỗ hoặc dễ gãy thì tách trách nhiệm (**SRP**), tách tầng (**SoC**) và dùng abstraction đúng mức (**SOLID**).
   * Làm việc với dữ liệu và nhiều người cùng code thì giữ ràng buộc/transaction chặt chẽ, chia nhánh/commit rõ ràng và không đẩy thông tin nhạy cảm lên repo.

3. **Tập thói quen kiểm chứng thay vì đoán mò:**
   * Kiểm thử cả trường hợp bình thường, biên và lỗi thay vì chỉ thử lúc dữ liệu đẹp.
   * Tìm đúng nguyên nhân gốc rễ khi có lỗi thông qua log, stack trace và kiểm tra dữ liệu thực tế.

4. **Biến tài liệu này thành cuốn sổ tay sống của riêng bạn:**
   * Dùng như checklist rà soát trước khi hoàn tất một chức năng hoặc gộp code.
   * Ghi thêm từng bài học thực tế từ chính các lỗi, vụ xung đột code hay kinh nghiệm dự án của bạn và đồng đội — chính những trải nghiệm đó sẽ làm bản quy tắc này ngày càng giá trị khi chia sẻ cho mọi người.