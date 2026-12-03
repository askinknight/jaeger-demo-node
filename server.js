// สำคัญมาก: ต้อง require tracing.js เป็นบรรทัดแรกสุดก่อน express
require('./tracing');

const express = require('express');
const axios = require('axios');
const { trace, SpanStatusCode } = require('@opentelemetry/api');

const app = express();
const tracer = trace.getTracer('demo-business-logic');
// ต่อจาก app.use(express.json());
const reportRoutes = require('./routes/report');
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use('/report', reportRoutes);

// ---------------------------------------------------------
// ตัวอย่าง Function ภายในที่ต้องการวัดเวลา (Custom Span)
// ---------------------------------------------------------
async function calculateOrderLogic(itemName, qty) {
  // สร้าง Span ย่อยภายใต้ Trace ปัจจุบัน
  return tracer.startActiveSpan('func:calculateOrderLogic', async (span) => {
    try {
      // 1. บันทึก Attribute (Metadata) ลงใน Span
      span.setAttribute('order.item', itemName);
      span.setAttribute('order.qty', qty);

      // 2. บันทึก Event (เปรียบเสมือน Log ที่ผูกติดกับช่วงเวลานี้)
      span.addEvent('เริ่มตรวจสอบสต็อกสินค้า');
      await new Promise((r) => setTimeout(r, 150)); // จำลองงานช้า 150ms

      span.addEvent('คำนวณส่วนลดเรียบร้อย', { discount_applied: true });
      await new Promise((r) => setTimeout(r, 100)); // จำลองงานช้า 100ms

      return { itemName, qty, totalPrice: qty * 250 };
    } catch (error) {
      span.recordException(error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      throw error;
    } finally {
      span.end(); // ต้องปิด Span เสมอเมื่อจบ Function
    }
  });
}

// ---------------------------------------------------------
// 1. Frontend Route (GET /)
// ---------------------------------------------------------
app.get('/', (req, res) => {
  res.render('index', { result: null });
});

// ---------------------------------------------------------
// 2. API GET (จำลองดึงข้อมูลจาก Third-party)
// ---------------------------------------------------------
app.get('/api/users', async (req, res) => {
  const currentSpan = trace.getActiveSpan();
  currentSpan?.addEvent('กำลังเรียก Third-party API (JSONPlaceholder)');

  // axios จะถูกดักจับเป็น Span ย่อยให้อัตโนมัติ
  const response = await axios.get('https://jsonplaceholder.typicode.com/users/1');

  res.json({
    source: 'Third-party API',
    user: response.data,
  });
});

// ---------------------------------------------------------
// 3. API POST (รับค่าจาก EJS -> เรียก Function -> เรียก Third-party)
// ---------------------------------------------------------
app.post('/order', async (req, res) => {
  const { item, qty } = req.body;
  const activeSpan = trace.getActiveSpan();

  // พิมพ์ Trace ID ออกที่ Console ของ Node.js เผื่อเอาไปค้นหาใน Jaeger
  const traceId = activeSpan?.spanContext().traceId;
  console.log(`[POST /order] TraceID: ${traceId} | สั่งซื้อ: ${item} x ${qty}`);

  try {
    // ขั้นตอน A: เรียก Function ภายใน (จะเห็นเป็นแท่งเวลาแยกต่างหาก)
    const orderSummary = await calculateOrderLogic(item, Number(qty));

    // ขั้นตอน B: ยิง Third-party API เพื่อจำลองการตัดบัตร/ส่งแจ้งเตือน
    activeSpan?.addEvent('กำลังส่งข้อมูลไป Third-party Webhook');
    const externalRes = await axios.post('https://jsonplaceholder.typicode.com/posts', {
      title: `Order: ${item}`,
      body: JSON.stringify(orderSummary),
      userId: 1,
    });

    res.render('index', {
      result: {
        traceId,
        orderSummary,
        externalStatus: externalRes.status,
      },
    });
  } catch (err) {
    res.status(500).send('เกิดข้อผิดพลาด: ' + err.message);
  }
});

app.listen(3000, () => {
  console.log('Server running at http://localhost:3000');
});