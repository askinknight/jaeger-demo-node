const { NodeSDK } = require('@opentelemetry/sdk-node');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');

const traceExporter = new OTLPTraceExporter({
  url: 'http://192.168.101.2:4318/v1/traces', // ชี้ไปที่ OTel Collector
});

const sdk = new NodeSDK({
  serviceName: 'demoweb', // ชื่อ Service ที่จะโชว์ใน Jaeger
  traceExporter,
  instrumentations: [
    getNodeAutoInstrumentations({
      // ปิด fs instrumentation เพื่อไม่ให้ log การอ่านไฟล์ view รกจนเกินไป
      '@opentelemetry/instrumentation-fs': { enabled: false },
    }),
  ],
});

sdk.start();

// ปิด SDK อย่างปลอดภัยเมื่อหยุดโปรเจกต์
process.on('SIGTERM', () => {
  sdk.shutdown().finally(() => process.exit(0));
});