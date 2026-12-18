import assert from "node:assert/strict";
import { after, test } from "node:test";
import jwt from "jsonwebtoken";
import Business from "../src/models/Business.js";
import Queue from "../src/models/Queue.js";
import QueueEntry from "../src/models/QueueEntry.js";
import Service from "../src/models/Service.js";
import User from "../src/models/User.js";
import app from "../src/app.js";
import getQueueDate from "../src/utils/queueDate.js";

const testSecret = "waitwise-queue-test-secret";
const previousSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = testSecret;

after(() => {
    if (previousSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = previousSecret;
    }
});

const ownerId = "507f1f77bcf86cd799439011";
const otherOwnerId = "507f1f77bcf86cd799439012";
const businessId = "507f1f77bcf86cd799439013";
const serviceId = "507f1f77bcf86cd799439014";
const queueId = "507f1f77bcf86cd799439015";
const entryId = "507f1f77bcf86cd799439016";
const staffId = "507f1f77bcf86cd799439017";
const trackingCode = "Q".repeat(43);

const makeToken = (id = ownerId, role = "owner") => jwt.sign(
    { id, role },
    testSecret,
    { algorithm: "HS256" }
);

const startServer = async () => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    return {
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        })
    };
};

const request = async (t, path, { token = makeToken(), ...options } = {}) => {
    const server = await startServer();
    t.after(server.close);
    const headers = { "content-type": "application/json", ...options.headers };
    if (token) {
        headers.authorization = `Bearer ${token}`;
    }
    return fetch(`${server.url}${path}`, { ...options, headers });
};

const makeBusiness = (overrides = {}) => ({
    _id: businessId,
    ownerId,
    name: "WaitWise Clinic",
    timezone: "America/Los_Angeles",
    isActive: true,
    ...overrides
});

const makeService = (overrides = {}) => ({
    _id: serviceId,
    businessId,
    name: "Consultation",
    averageServiceMinutes: 10,
    isActive: true,
    ...overrides
});

const makeQueue = (overrides = {}) => ({
    _id: queueId,
    businessId,
    serviceId,
    queueDate: getQueueDate(new Date(), "America/Los_Angeles"),
    status: "open",
    tokenPrefix: "A",
    nextTokenNumber: 1,
    averageServiceMinutes: 10,
    ...overrides
});

const makeQueueEntry = (overrides = {}) => ({
    _id: entryId,
    queueId,
    businessId,
    customerName: "Guest",
    customerPhone: "5551234",
    tokenNumber: 1,
    sequence: 1,
    trackingCode,
    status: "waiting",
    joinedAt: new Date("2026-12-18T10:00:00.000Z"),
    ...overrides
});

const mockAssignedStaff = (t, assignedBusinessId = businessId) => {
    t.mock.method(User, "findById", () => ({
        select: async (fields) => {
            assert.equal(fields, "role businessId");
            return { role: "staff", businessId: assignedBusinessId };
        }
    }));
};

test("queue dates use the business timezone across UTC day boundaries", () => {
    const instant = new Date("2026-01-01T02:00:00.000Z");
    assert.equal(getQueueDate(instant, "America/Los_Angeles"), "2025-12-31");
    assert.equal(getQueueDate(instant, "Asia/Kolkata"), "2026-01-01");
});

test("queue and entry models define defaults, references, timestamps, and unique indexes", async () => {
    const queue = new Queue({
        businessId,
        serviceId,
        queueDate: "2026-12-18",
        averageServiceMinutes: 10
    });
    assert.equal(queue.status, "open");
    assert.equal(queue.tokenPrefix, "A");
    assert.equal(queue.nextTokenNumber, 1);
    assert.equal(Queue.schema.options.timestamps, true);
    assert.equal(Queue.schema.path("businessId").options.ref, "Business");
    assert.equal(Queue.schema.path("serviceId").options.ref, "Service");
    await queue.validate();

    const queueIndex = Queue.schema.indexes().find(([fields]) =>
        fields.businessId === 1 && fields.serviceId === 1 && fields.queueDate === 1
    );
    assert.equal(queueIndex[1].unique, true);

    const entry = new QueueEntry({
        queueId,
        businessId,
        customerName: " Guest ",
        customerPhone: " 5551234 ",
        tokenNumber: 1,
        sequence: 1,
        trackingCode
    });
    assert.equal(entry.customerName, "Guest");
    assert.equal(entry.customerPhone, "5551234");
    assert.equal(entry.status, "waiting");
    assert.equal(QueueEntry.schema.options.timestamps, true);
    assert.equal(QueueEntry.schema.path("trackingCode").options.unique, true);
    await entry.validate();

    const tokenIndex = QueueEntry.schema.indexes().find(([fields]) =>
        fields.queueId === 1 && fields.tokenNumber === 1
    );
    assert.equal(tokenIndex[1].unique, true);

    const activePhoneIndex = QueueEntry.schema.indexes().find(([fields, options]) =>
        fields.queueId === 1 && fields.customerPhone === 1 && options.unique
    );
    assert.deepEqual(activePhoneIndex[1].partialFilterExpression, {
        status: { $in: ["waiting", "called"] }
    });
});

test("queue creation uses the business timezone and reuses an existing queue", async (t) => {
    const date = getQueueDate(new Date(), "America/Los_Angeles");
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(Service, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: serviceId, businessId });
        return makeService();
    });

    let createCount = 0;
    let existing;
    t.mock.method(Queue, "findOne", async (filter) => {
        assert.deepEqual(filter, { businessId, serviceId, queueDate: date });
        return existing;
    });
    t.mock.method(Queue, "create", async (data) => {
        createCount += 1;
        assert.equal(data.averageServiceMinutes, 10);
        existing = makeQueue(data);
        return existing;
    });

    const createdResponse = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { method: "POST" }
    );
    assert.equal(createdResponse.status, 201);
    assert.equal((await createdResponse.json()).queue.queueDate, date);
    assert.equal(createCount, 1);

    existing.status = "paused";
    const reusedResponse = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { method: "POST" }
    );
    assert.equal(reusedResponse.status, 200);
    assert.equal((await reusedResponse.json()).queue.status, "paused");
    assert.equal(createCount, 1);
});

test("queue creation requires ownership and active business/service records", async (t) => {
    let owner = otherOwnerId;
    let businessActive = true;
    let serviceActive = true;
    t.mock.method(Business, "findById", async () =>
        makeBusiness({ ownerId: owner, isActive: businessActive })
    );
    t.mock.method(Service, "findOne", async () => makeService({ isActive: serviceActive }));
    t.mock.method(Queue, "findOne", async () => null);
    t.mock.method(Queue, "create", async () => {
        assert.fail("Unauthorized or inactive businesses must not open queues");
    });

    const unauthenticated = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { token: null, method: "POST" }
    );
    assert.equal(unauthenticated.status, 401);

    const denied = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { method: "POST" }
    );
    assert.equal(denied.status, 403);

    owner = ownerId;
    businessActive = false;
    const inactiveBusiness = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { method: "POST" }
    );
    assert.equal(inactiveBusiness.status, 403);

    businessActive = true;
    serviceActive = false;
    const inactiveService = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { method: "POST" }
    );
    assert.equal(inactiveService.status, 403);
});

test("business owner can view only today's queues and change queue status", async (t) => {
    const date = getQueueDate(new Date(), "America/Los_Angeles");
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(Queue, "find", async (filter) => {
        assert.deepEqual(filter, { businessId, queueDate: date });
        return [makeQueue()];
    });

    const listResponse = await request(t, `/api/businesses/${businessId}/queues`);
    const listBody = await listResponse.json();
    assert.equal(listResponse.status, 200);
    assert.equal(listBody.queueDate, date);
    assert.equal(listBody.queues.length, 1);

    let saved = 0;
    const queue = makeQueue({
        save: async () => {
            saved += 1;
        }
    });
    t.mock.method(Queue, "findById", async () => queue);
    const pauseResponse = await request(t, `/api/queues/${queueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "paused" })
    });
    assert.equal(pauseResponse.status, 200);
    assert.equal((await pauseResponse.json()).queue.status, "paused");
    assert.equal(saved, 1);
});

test("public service queue lookup returns only today's joinable queue details", async (t) => {
    let currentQueue = makeQueue();
    const date = getQueueDate(new Date(), "America/Los_Angeles");
    t.mock.method(Business, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: businessId, isActive: true });
        return makeBusiness();
    });
    t.mock.method(Service, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: serviceId, businessId, isActive: true });
        return makeService();
    });
    t.mock.method(Queue, "findOne", async (filter) => {
        assert.deepEqual(filter, { businessId, serviceId, queueDate: date });
        return currentQueue;
    });

    const foundResponse = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { token: null }
    );
    const foundBody = await foundResponse.json();
    assert.equal(foundResponse.status, 200);
    assert.deepEqual(foundBody.queue, {
        id: queueId,
        queueDate: currentQueue.queueDate,
        status: "open"
    });
    assert.equal(foundBody.queue.businessId, undefined);
    assert.equal(foundBody.queue.serviceId, undefined);

    currentQueue = null;
    const missingResponse = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { token: null }
    );
    assert.equal(missingResponse.status, 200);
    assert.equal((await missingResponse.json()).queue, null);
});

test("public service queue lookup validates IDs and requires an active business", async (t) => {
    const invalidIdResponse = await request(
        t,
        `/api/businesses/invalid/services/${serviceId}/queue`,
        { token: null }
    );
    assert.equal(invalidIdResponse.status, 400);

    t.mock.method(Business, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: businessId, isActive: true });
        return null;
    });
    t.mock.method(Service, "findOne", async () => {
        assert.fail("An inactive or missing business must not expose service queue data");
    });

    const missingBusinessResponse = await request(
        t,
        `/api/businesses/${businessId}/services/${serviceId}/queue`,
        { token: null }
    );
    assert.equal(missingBusinessResponse.status, 404);
});

test("queue status changes and queue viewing enforce ownership and validate input", async (t) => {
    const queue = makeQueue();
    t.mock.method(Queue, "findById", async () => queue);
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));

    const denied = await request(t, `/api/queues/${queueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "closed" })
    });
    assert.equal(denied.status, 403);

    const invalidStatus = await request(t, `/api/queues/${queueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "invalid" })
    });
    assert.equal(invalidStatus.status, 400);

    const invalidQueueId = await request(t, "/api/queues/not-valid");
    assert.equal(invalidQueueId.status, 400);
});

test("public queue information does not expose database IDs or customer data", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(Service, "findById", async () => makeService());
    t.mock.method(QueueEntry, "countDocuments", async (filter) => {
        assert.deepEqual(filter, { queueId, status: "waiting" });
        return 2;
    });

    const response = await request(t, `/api/queues/${queueId}`, { token: null });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.queue.waitingCount, 2);
    assert.equal(body.queue.status, "open");
    assert.equal(body.queue.businessId, undefined);
    assert.equal(body.queue.serviceId, undefined);
    assert.equal(body.queue.trackingCode, undefined);
    assert.equal(body.queue.customerPhone, undefined);
});

test("paused and closed queues reject guest joins", async (t) => {
    let status = "paused";
    t.mock.method(Queue, "findById", async () => makeQueue({ status }));
    t.mock.method(QueueEntry, "findOne", async () => null);
    t.mock.method(Queue, "findOneAndUpdate", async () => {
        assert.fail("Paused and closed queues must not allocate tokens");
    });

    for (const queueStatus of ["paused", "closed"]) {
        status = queueStatus;
        const response = await request(t, `/api/queues/${queueId}/join`, {
            token: null,
            method: "POST",
            body: JSON.stringify({ customerName: "Guest", customerPhone: "5551234" })
        });
        assert.equal(response.status, 409);
    }
});

test("a customer with an active phone entry cannot join the same queue again", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(QueueEntry, "findOne", async (filter) => {
        assert.deepEqual(filter, {
            queueId,
            customerPhone: "5551234",
            status: { $in: ["waiting", "called"] }
        });
        return { _id: entryId };
    });
    t.mock.method(Queue, "findOneAndUpdate", async () => {
        assert.fail("Duplicate active entries must not allocate another token");
    });

    const response = await request(t, `/api/queues/${queueId}/join`, {
        token: null,
        method: "POST",
        body: JSON.stringify({ customerName: "Guest", customerPhone: " 5551234 " })
    });

    assert.equal(response.status, 409);
});

test("the active-phone unique index handles duplicate joins that race", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(QueueEntry, "findOne", async () => null);
    t.mock.method(Queue, "findOneAndUpdate", async () => makeQueue());
    t.mock.method(QueueEntry, "create", async () => {
        throw Object.assign(new Error("duplicate key"), { code: 11000 });
    });

    const response = await request(t, `/api/queues/${queueId}/join`, {
        token: null,
        method: "POST",
        body: JSON.stringify({ customerName: "Guest", customerPhone: "5551234" })
    });

    assert.equal(response.status, 409);
});

test("guest join atomically assigns a token and calculates initial position and ETA", async (t) => {
    const queue = makeQueue({ nextTokenNumber: 4, averageServiceMinutes: 12 });
    let createdEntry;
    t.mock.method(Queue, "findById", async () => queue);
    t.mock.method(QueueEntry, "findOne", async () => null);
    t.mock.method(Queue, "findOneAndUpdate", async (filter, update, options) => {
        assert.deepEqual(filter, { _id: queueId, status: "open" });
        assert.deepEqual(update, { $inc: { nextTokenNumber: 1 } });
        assert.equal(options.returnDocument, "before");
        return queue;
    });
    t.mock.method(QueueEntry, "create", async (data) => {
        createdEntry = { _id: entryId, ...data, status: "waiting" };
        return createdEntry;
    });
    t.mock.method(QueueEntry, "countDocuments", async (filter) => {
        assert.deepEqual(filter, {
            queueId,
            status: "waiting",
            sequence: { $lt: 4 }
        });
        return 3;
    });

    const response = await request(t, `/api/queues/${queueId}/join`, {
        token: null,
        method: "POST",
        body: JSON.stringify({ customerName: " Guest ", customerPhone: " 5551234 " })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(createdEntry.customerName, "Guest");
    assert.equal(createdEntry.customerPhone, "5551234");
    assert.equal(createdEntry.businessId, businessId);
    assert.equal(createdEntry.tokenNumber, 4);
    assert.equal(createdEntry.sequence, 4);
    assert.equal(body.entry.tokenNumber, "A4");
    assert.match(body.entry.trackingCode, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(body.entry.status, "waiting");
    assert.equal(body.entry.position, 4);
    assert.equal(body.entry.approximateEtaMinutes, 36);
    assert.equal(body.entry.etaIsApproximate, true);
    assert.equal(body.entry.customerPhone, undefined);
});

test("concurrent guest joins receive unique token numbers", async (t) => {
    let nextTokenNumber = 1;
    const createdEntries = [];
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(QueueEntry, "findOne", async () => null);
    t.mock.method(Queue, "findOneAndUpdate", async () => {
        const allocation = makeQueue({ nextTokenNumber });
        nextTokenNumber += 1;
        return allocation;
    });
    t.mock.method(QueueEntry, "create", async (data) => {
        const entry = { ...data, status: "waiting" };
        createdEntries.push(entry);
        return entry;
    });
    t.mock.method(QueueEntry, "countDocuments", async () => 0);

    const responses = await Promise.all(
        Array.from({ length: 10 }, (_, index) => request(t, `/api/queues/${queueId}/join`, {
            token: null,
            method: "POST",
            body: JSON.stringify({
                customerName: `Guest ${index}`,
                customerPhone: `555${String(index).padStart(4, "0")}`
            })
        }))
    );
    const bodies = await Promise.all(responses.map((response) => response.json()));
    const tokens = bodies
        .map((body) => body.entry.tokenNumber)
        .sort((left, right) => Number(left.slice(1)) - Number(right.slice(1)));

    assert.ok(responses.every((response) => response.status === 201));
    assert.deepEqual(tokens, Array.from({ length: 10 }, (_, index) => `A${index + 1}`));
    assert.equal(new Set(createdEntries.map((entry) => entry.tokenNumber)).size, 10);
});

test("tracking code lookup returns only private-safe token, position, and approximate ETA data", async (t) => {
    t.mock.method(QueueEntry, "findOne", async (filter) => {
        assert.deepEqual(filter, { trackingCode });
        return {
            _id: entryId,
            queueId,
            customerName: "Private Guest",
            customerPhone: "5551234",
            tokenNumber: 5,
            sequence: 5,
            trackingCode,
            status: "waiting"
        };
    });
    t.mock.method(Queue, "findById", async () => makeQueue({
        averageServiceMinutes: 12
    }));
    t.mock.method(QueueEntry, "countDocuments", async (filter) => {
        assert.deepEqual(filter, {
            queueId,
            status: "waiting",
            sequence: { $lt: 5 }
        });
        return 3;
    });

    const response = await request(t, `/api/queue-entries/track/${trackingCode}`, {
        token: null
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.tracking.tokenNumber, "A5");
    assert.equal(body.tracking.status, "waiting");
    assert.equal(body.tracking.position, 4);
    assert.equal(body.tracking.approximateEtaMinutes, 36);
    assert.equal(body.tracking.etaIsApproximate, true);
    assert.equal(body.tracking.customerPhone, undefined);
    assert.equal(body.tracking.customerName, undefined);
    assert.equal(body.tracking.trackingCode, undefined);
    assert.equal(body.tracking.queueId, undefined);
    assert.equal(body.tracking.businessId, undefined);
    assert.equal(body.tracking.id, undefined);
});

test("queue endpoints validate IDs and return not found for missing resources", async (t) => {
    const invalidJoin = await request(t, "/api/queues/invalid/join", {
        token: null,
        method: "POST",
        body: JSON.stringify({ customerName: "Guest", customerPhone: "5551234" })
    });
    assert.equal(invalidJoin.status, 400);

    t.mock.method(Queue, "findById", async () => null);
    const missingQueue = await request(t, `/api/queues/${queueId}/join`, {
        token: null,
        method: "POST",
        body: JSON.stringify({ customerName: "Guest", customerPhone: "5551234" })
    });
    assert.equal(missingQueue.status, 404);

    const invalidTrackingCode = await request(t, "/api/queue-entries/track/short", {
        token: null
    });
    assert.equal(invalidTrackingCode.status, 400);

    t.mock.method(QueueEntry, "findOne", async () => null);
    const missingEntry = await request(t, `/api/queue-entries/track/${trackingCode}`, {
        token: null
    });
    assert.equal(missingEntry.status, 404);
});

test("staff calls the earliest waiting customer atomically", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    mockAssignedStaff(t);

    const calledAt = new Date();
    const earliest = makeQueueEntry({
        _id: entryId,
        customerName: "First Guest",
        tokenNumber: 3,
        sequence: 3,
        calledAt,
        status: "called"
    });
    t.mock.method(QueueEntry, "findOneAndUpdate", async (filter, update, options) => {
        assert.deepEqual(filter, { queueId, status: "waiting" });
        assert.deepEqual(update.$set, { status: "called", calledAt: update.$set.calledAt });
        assert.ok(update.$set.calledAt instanceof Date);
        assert.deepEqual(options, { sort: { sequence: 1 }, returnDocument: "after" });
        return earliest;
    });

    const response = await request(t, `/api/queues/${queueId}/next`, {
        method: "POST",
        token: makeToken(staffId, "staff")
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.entry.customerName, "First Guest");
    assert.equal(body.entry.tokenNumber, "A3");
    assert.equal(body.entry.status, "called");
    assert.equal(body.entry.calledAt, calledAt.toISOString());
    assert.equal(body.entry.trackingCode, undefined);
});

test("call-next returns not found when no customer is waiting", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(QueueEntry, "findOneAndUpdate", async () => null);

    const response = await request(t, `/api/queues/${queueId}/next`, {
        method: "POST"
    });

    assert.equal(response.status, 404);
    assert.equal((await response.json()).message, "No waiting customers");
});

test("concurrent call-next requests claim distinct customers", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness());
    const waiting = [
        makeQueueEntry({ _id: entryId, customerName: "First", tokenNumber: 1, sequence: 1 }),
        makeQueueEntry({
            _id: "507f1f77bcf86cd799439018",
            customerName: "Second",
            tokenNumber: 2,
            sequence: 2
        })
    ];
    t.mock.method(QueueEntry, "findOneAndUpdate", async (filter, update, options) => {
        assert.deepEqual(filter, { queueId, status: "waiting" });
        assert.deepEqual(options.sort, { sequence: 1 });
        const entry = waiting.find((candidate) => candidate.status === "waiting");
        if (!entry) {
            return null;
        }
        entry.status = update.$set.status;
        entry.calledAt = update.$set.calledAt;
        return entry;
    });

    const responses = await Promise.all([
        request(t, `/api/queues/${queueId}/next`, { method: "POST" }),
        request(t, `/api/queues/${queueId}/next`, { method: "POST" })
    ]);
    const bodies = await Promise.all(responses.map((response) => response.json()));

    assert.ok(responses.every((response) => response.status === 200));
    assert.deepEqual(
        bodies.map((body) => body.entry.customerName).sort(),
        ["First", "Second"]
    );
});

test("queue actions reject users who do not own or belong to the business", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    mockAssignedStaff(t, "507f1f77bcf86cd799439019");
    t.mock.method(QueueEntry, "findOneAndUpdate", async () => {
        assert.fail("Unauthorized users must not update queue entries");
    });

    const response = await request(t, `/api/queues/${queueId}/next`, {
        method: "POST",
        token: makeToken(staffId, "staff")
    });

    assert.equal(response.status, 403);
});

test("only a called entry can be completed and completion is atomic", async (t) => {
    const calledEntry = makeQueueEntry({ status: "called" });
    t.mock.method(QueueEntry, "findById", async () => calledEntry);
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    mockAssignedStaff(t);

    let updateCount = 0;
    t.mock.method(QueueEntry, "findOneAndUpdate", async (filter, update, options) => {
        updateCount += 1;
        assert.deepEqual(filter, { _id: entryId, status: "called" });
        assert.equal(update.$set.status, "completed");
        assert.ok(update.$set.completedAt instanceof Date);
        assert.equal(options.returnDocument, "after");
        return { ...calledEntry, ...update.$set };
    });

    const response = await request(t, `/api/queue-entries/${entryId}/complete`, {
        method: "PATCH",
        token: makeToken(staffId, "staff")
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.entry.status, "completed");
    assert.ok(body.entry.completedAt);
    assert.equal(body.entry.trackingCode, undefined);
    assert.equal(updateCount, 1);
});

test("completion rejects an entry that is not currently called", async (t) => {
    t.mock.method(QueueEntry, "findById", async () => makeQueueEntry({ status: "waiting" }));
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(QueueEntry, "findOneAndUpdate", async () => null);

    const response = await request(t, `/api/queue-entries/${entryId}/complete`, {
        method: "PATCH"
    });

    assert.equal(response.status, 409);
});

test("waiting and called entries can be skipped, while terminal entries cannot", async (t) => {
    let currentStatus = "called";
    t.mock.method(QueueEntry, "findById", async () => makeQueueEntry({ status: currentStatus }));
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(QueueEntry, "findOneAndUpdate", async (filter, update) => {
        assert.deepEqual(filter, {
            _id: entryId,
            status: { $in: ["waiting", "called"] }
        });
        assert.equal(update.$set.status, "skipped");
        if (currentStatus === "completed") {
            return null;
        }
        return { ...makeQueueEntry(), ...update.$set };
    });

    const skipped = await request(t, `/api/queue-entries/${entryId}/skip`, {
        method: "PATCH"
    });
    assert.equal(skipped.status, 200);
    assert.equal((await skipped.json()).entry.status, "skipped");

    currentStatus = "completed";
    const invalidTransition = await request(t, `/api/queue-entries/${entryId}/skip`, {
        method: "PATCH"
    });
    assert.equal(invalidTransition.status, 409);
});

test("staff queue-entry listing includes dashboard fields without tracking codes", async (t) => {
    t.mock.method(Queue, "findById", async () => makeQueue());
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    mockAssignedStaff(t);
    const joinedAt = new Date("2026-12-18T10:00:00.000Z");
    const calledAt = new Date("2026-12-18T10:05:00.000Z");
    const entries = [
        makeQueueEntry({
            _id: entryId,
            customerName: "Guest One",
            customerPhone: "5551234",
            tokenNumber: 1,
            joinedAt,
            trackingCode: "secret-code"
        }),
        makeQueueEntry({
            _id: "507f1f77bcf86cd799439018",
            customerName: "Guest Two",
            customerPhone: "5555678",
            tokenNumber: 2,
            sequence: 2,
            status: "called",
            joinedAt,
            calledAt,
            trackingCode: "another-secret"
        })
    ];
    t.mock.method(QueueEntry, "find", (filter) => {
        assert.deepEqual(filter, { queueId });
        return {
            select(fields) {
                assert.equal(fields, "customerName tokenNumber status joinedAt calledAt sequence");
                return this;
            },
            sort(fields) {
                assert.deepEqual(fields, { sequence: 1 });
                return Promise.resolve(entries);
            }
        };
    });

    const response = await request(t, `/api/queues/${queueId}/entries`, {
        token: makeToken(staffId, "staff")
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.entries.length, 2);
    assert.equal(body.entries[0].customerName, "Guest One");
    assert.equal(body.entries[0].tokenNumber, "A1");
    assert.equal(body.entries[0].status, "waiting");
    assert.equal(body.entries[0].joinedAt, joinedAt.toISOString());
    assert.equal(body.entries[0].calledAt, null);
    assert.equal(body.entries[1].calledAt, calledAt.toISOString());
    assert.equal(body.entries[0].customerPhone, undefined);
    assert.equal(body.entries[0].trackingCode, undefined);
});
