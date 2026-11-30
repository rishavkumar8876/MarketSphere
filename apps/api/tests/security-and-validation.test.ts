import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { signAccessToken } from '../src/utils/jwt.js';

describe('Marketplace Security, RBAC & Validation', () => {
  const customerToken = signAccessToken({
    sub: '00000000-0000-0000-0000-000000000001',
    email: 'customer@marketsphere.local',
    roles: ['customer'],
  });

  const sellerToken = signAccessToken({
    sub: '00000000-0000-0000-0000-000000000002',
    email: 'seller1@marketsphere.local',
    roles: ['seller'],
    sellerId: '00000000-0000-0000-0000-000000000010',
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/v1/orders');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces RBAC: customer cannot access admin, warehouse, support, or seller endpoints', async () => {
    const [adminRes, whRes, supRes, selRes] = await Promise.all([
      request(app).get('/api/v1/admin/sellers').set('Authorization', `Bearer ${customerToken}`),
      request(app).get('/api/v1/warehouse/inventory').set('Authorization', `Bearer ${customerToken}`),
      request(app).get('/api/v1/support/returns').set('Authorization', `Bearer ${customerToken}`),
      request(app).get('/api/v1/seller/products').set('Authorization', `Bearer ${customerToken}`),
    ]);

    expect(adminRes.status).toBe(403);
    expect(whRes.status).toBe(403);
    expect(supRes.status).toBe(403);
    expect(selRes.status).toBe(403);
  });

  it('rejects weak passwords and invalid emails on registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'not-an-email',
      password: 'weak',
      fullName: 'A',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires Idempotency-Key on checkout', async () => {
    const res = await request(app)
      .post('/api/v1/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          line1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'US',
        },
      });
    expect(res.status).toBe(400);
  });

  it('rejects payment and shipping webhooks with invalid HMAC signature', async () => {
    const payRes = await request(app)
      .post('/api/v1/webhooks/payments')
      .set('X-Webhook-Signature', 'tampered_signature')
      .send({
        eventId: 'evt_1',
        eventType: 'payment.succeeded',
        providerIntentId: 'pi_1',
        orderId: '00000000-0000-0000-0000-000000000099',
        amountCents: 1000,
      });
    expect(payRes.status).toBe(401);
    expect(payRes.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');

    const shipRes = await request(app)
      .post('/api/v1/webhooks/shipping')
      .set('X-Webhook-Signature', 'invalid_sig')
      .send({ trackingNumber: 'TRK-123', status: 'DELIVERED' });
    expect(shipRes.status).toBe(401);
  });

  it('rejects non-image uploads and spoofed image magic bytes', async () => {
    const res = await request(app)
      .post('/api/v1/uploads/product-image')
      .set('Authorization', `Bearer ${sellerToken}`)
      .attach('file', Buffer.from('not-a-real-png-payload'), {
        filename: 'evil.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_SIGNATURE');
  });
});
