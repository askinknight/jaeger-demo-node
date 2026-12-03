const axios = require('axios');
const { trace } = require('@opentelemetry/api');

const tracer = trace.getTracer('report-service');

async function generateSummary(userId) {
  // สร้าง Span ย่อยสำหรับ Function ภายใน (Manual Span)
  return tracer.startActiveSpan('func:generateSummary', async (span) => {
    try {
      span.setAttribute('report.userId', userId);
      span.addEvent('กำลังดึงข้อมูลประวัติจาก Third-party');

      // axios จะถูกจับ Auto และผูกเข้ากับ Trace เดียวกันทันที
      const res = await axios.get(`https://jsonplaceholder.typicode.com/posts?userId=${userId}`);
      return { userId, totalPosts: res.data.length };
    } finally {
      span.end();
    }
  });
}

module.exports = { generateSummary };