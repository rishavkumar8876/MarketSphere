export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'MarketSphere Commerce API',
    version: '1.0.0',
    description:
      'Multi-vendor commerce, concurrency-safe inventory reservation, payments, shipping, returns, and settlement APIs.',
  },
  servers: [{ url: 'http://localhost:4000/api/v1', description: 'Local Development' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a customer account',
        responses: { '201': { description: 'User registered' }, '409': { description: 'Email exists' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive JWT access + refresh tokens',
        responses: { '200': { description: 'Authenticated' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token with reuse detection',
        responses: { '200': { description: 'New token pair issued' } },
      },
    },
    '/products': {
      get: {
        tags: ['Catalog'],
        summary: 'Search, filter, sort, and paginate active marketplace products',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price_asc', 'price_desc'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
        ],
        responses: { '200': { description: 'Paginated product list' } },
      },
    },
    '/products/{slug}': {
      get: {
        tags: ['Catalog'],
        summary: 'Get product details, variants/SKUs, stock, and reviews',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product details' }, '404': { description: 'Not found' } },
      },
    },
    '/cart': {
      get: {
        tags: ['Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Get authenticated customer cart',
        responses: { '200': { description: 'Cart contents' } },
      },
    },
    '/checkout': {
      post: {
        tags: ['Checkout'],
        security: [{ bearerAuth: [] }],
        summary: 'Idempotent checkout with concurrency-safe inventory reservation',
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '201': { description: 'Order created and stock reserved' },
          '200': { description: 'Idempotent replay' },
          '409': { description: 'Insufficient stock or coupon limit' },
        },
      },
    },
    '/orders': {
      get: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'List authenticated customer orders',
        responses: { '200': { description: 'Order list' } },
      },
    },
    '/payments/intent': {
      post: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Create sandbox payment intent for an order',
        responses: { '200': { description: 'Payment intent' } },
      },
    },
    '/webhooks/payments': {
      post: {
        tags: ['Webhooks'],
        summary: 'HMAC-verified, deduplicated payment gateway webhook',
        parameters: [{ name: 'X-Webhook-Signature', in: 'header', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Processed or deduplicated' }, '401': { description: 'Invalid signature' } },
      },
    },
    '/webhooks/shipping': {
      post: {
        tags: ['Webhooks'],
        summary: 'HMAC-verified shipping carrier tracking callback',
        parameters: [{ name: 'X-Webhook-Signature', in: 'header', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Shipment updated' }, '401': { description: 'Invalid signature' } },
      },
    },
    '/support/refunds': {
      post: {
        tags: ['Returns & Refunds'],
        security: [{ bearerAuth: [] }],
        summary: 'Issue an idempotent refund for a captured payment',
        parameters: [{ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Refund issued' }, '200': { description: 'Deduplicated replay' } },
      },
    },
  },
};
