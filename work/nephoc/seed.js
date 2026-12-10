const q=(text,options,answer,explanation)=>({text,options,answer,explanation});
const samples=[
 {id:'ham-so',title:'Hàm số bậc nhất',subject:'Toán học',level:'Lớp 9',description:'Ôn hệ số góc, đồ thị và mối liên hệ giữa hai đường thẳng.',style:'math',questions:[
 q('Hệ số góc của đường thẳng y = 3x − 2 bằng bao nhiêu?',['−2','2','3','−3'],2,'Trong y = ax + b, hệ số góc là a. Ở đây a = 3.'),
 q('Điểm nào thuộc đồ thị y = 2x + 1?',['(0; 2)','(1; 3)','(2; 3)','(−1; 1)'],1,'Thay x = 1, ta có y = 2 × 1 + 1 = 3.'),
 q('Hàm số nào nghịch biến trên ℝ?',['y = 2x − 1','y = x + 3','y = 4x','y = −x + 2'],3,'Hàm số bậc nhất nghịch biến khi hệ số góc âm.'),
 q('Đường thẳng y = 4x − 5 cắt trục tung tại điểm nào?',['(0; −5)','(−5; 0)','(0; 4)','(4; 0)'],0,'Trên trục tung, x = 0, nên y = −5.'),
 q('Đường thẳng nào song song với y = 2x + 3?',['y = −2x + 3','y = 3x + 2','y = 2x − 1','y = x + 3'],2,'Hai đường thẳng có cùng hệ số góc 2 và tung độ gốc khác nhau.'),
 q('Hai đường thẳng y = x + 1 và y = −x + 5 cắt nhau tại đâu?',['(1; 2)','(2; 3)','(3; 2)','(0; 5)'],1,'Giải x + 1 = −x + 5 được x = 2. Khi đó y = 3.')]},
 {id:'hien-tai',title:'Thì hiện tại đơn',subject:'Tiếng Anh',level:'Lớp 6',description:'Luyện cách chia động từ, đặt câu hỏi và diễn đạt thói quen.',style:'english',questions:[
 q('She ___ to school by bike every day.',['go','going','goes','gone'],2,'Với chủ ngữ she, động từ go ở hiện tại đơn là goes.'),
 q('___ they play football on Sundays?',['Do','Does','Is','Are'],0,'Dùng trợ động từ Do với chủ ngữ they và động từ thường.'),
 q('My father ___ coffee.',['don’t drink','doesn’t drinks','not drink','doesn’t drink'],3,'Sau doesn’t, động từ giữ nguyên mẫu.'),
 q('Chọn trạng từ thích hợp cho hành động xảy ra mỗi lần.',['Never','Always','Rarely','Sometimes'],1,'Always nghĩa là luôn luôn.'),
 q('The sun ___ in the east.',['rises','rise','rising','is rise'],0,'Sự thật hiển nhiên dùng hiện tại đơn. The sun là chủ ngữ số ít.')]},
 {id:'dinh-luat-ohm',title:'Định luật Ohm',subject:'Vật lí',level:'Lớp 9',description:'Tìm mối liên hệ giữa cường độ dòng điện, hiệu điện thế và điện trở.',style:'physics',questions:[
 q('Công thức nào biểu diễn định luật Ohm?',['I = U × R','I = R/U','I = U/R','I = U + R'],2,'Cường độ dòng điện bằng hiệu điện thế chia cho điện trở.'),
 q('Điện trở 6 Ω được mắc vào hiệu điện thế 12 V. Cường độ dòng điện là bao nhiêu?',['0,5 A','2 A','6 A','72 A'],1,'I = U/R = 12/6 = 2 A.'),
 q('Đơn vị đo điện trở là gì?',['Ampe','Vôn','Oát','Ôm'],3,'Điện trở có đơn vị là ôm, kí hiệu Ω.'),
 q('Giữ nguyên điện trở, tăng hiệu điện thế lên gấp đôi thì cường độ dòng điện thay đổi thế nào?',['Tăng gấp đôi','Giảm một nửa','Không đổi','Tăng gấp bốn'],0,'Vì I = U/R nên khi R cố định, I tỉ lệ thuận với U.'),
 q('Dòng điện 0,2 A đi qua điện trở 15 Ω. Hiệu điện thế hai đầu điện trở bằng bao nhiêu?',['75 V','0,3 V','3 V','15,2 V'],2,'U = I × R = 0,2 × 15 = 3 V.')]},
].map(t=>({...t,published:true}));
