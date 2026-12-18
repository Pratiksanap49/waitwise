import assert from "node:assert/strict";
import { after, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Business from "../src/models/Business.js";
import Service from "../src/models/Service.js";
import User from "../src/models/User.js";
import app from "../src/app.js";

const testSecret = "waitwise-business-service-test-secret";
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
const staffId = "507f1f77bcf86cd799439017";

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
    name: "WaitWise Clinic",
    category: "Healthcare",
    ownerId,
    timezone: "Asia/Kolkata",
    isActive: true,
    ...overrides
});

const makeService = (overrides = {}) => ({
    _id: serviceId,
    businessId,
    name: "Consultation",
    averageServiceMinutes: 30,
    isActive: true,
    ...overrides
});

const collationQuery = (result) => ({
    collation: async (options) => {
        assert.deepEqual(options, { locale: "en", strength: 2 });
        return result;
    }
});

test("business and service models apply required fields, defaults, and timestamps", async () => {
    const business = new Business({
        name: " WaitWise Clinic ",
        category: "Healthcare",
        ownerId
    });
    assert.equal(business.name, "WaitWise Clinic");
    assert.equal(business.timezone, "Asia/Kolkata");
    assert.equal(business.isActive, true);
    assert.equal(Business.schema.options.timestamps, true);
    assert.equal(Business.schema.path("name").isRequired, true);
    assert.equal(Business.schema.path("category").isRequired, true);
    assert.equal(Business.schema.path("ownerId").isRequired, true);
    assert.equal(Business.schema.path("ownerId").options.unique, true);
    assert.equal(Business.schema.path("ownerId").options.ref, "User");
    await business.validate();

    const service = new Service({
        businessId,
        name: "Consultation",
        averageServiceMinutes: 30
    });
    assert.equal(service.isActive, true);
    assert.equal(Service.schema.options.timestamps, true);
    assert.equal(Service.schema.path("businessId").isRequired, true);
    assert.equal(Service.schema.path("businessId").options.ref, "Business");
    assert.equal(Service.schema.path("name").isRequired, true);
    assert.equal(Service.schema.path("averageServiceMinutes").isRequired, true);
    await service.validate();
    await assert.rejects(new Service({
        businessId,
        name: "Invalid",
        averageServiceMinutes: 0
    }).validate());

    const nameIndex = Service.schema.indexes().find(([fields]) =>
        fields.businessId === 1 && fields.name === 1
    );
    assert.equal(nameIndex[1].unique, true);
    assert.deepEqual(nameIndex[1].collation, { locale: "en", strength: 2 });
    assert.equal(nameIndex[1].partialFilterExpression, undefined);
});

test("authenticated owner creates a business using the token owner ID", async (t) => {
    t.mock.method(Business, "findOne", async () => null);
    let created;
    t.mock.method(Business, "create", async (data) => {
        created = data;
        return makeBusiness({
            ...data,
            timezone: data.timezone ?? "Asia/Kolkata",
            isActive: true
        });
    });

    const response = await request(t, "/api/businesses", {
        method: "POST",
        body: JSON.stringify({ name: "WaitWise Clinic", category: "Healthcare" })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(created.ownerId, ownerId);
    assert.equal(body.business.id, businessId);
    assert.equal(body.business.ownerId, undefined);
});

test("an owner cannot create a second business", async (t) => {
    t.mock.method(Business, "findOne", async () => makeBusiness());
    t.mock.method(Business, "create", async () => {
        assert.fail("A duplicate business must not be created");
    });

    const response = await request(t, "/api/businesses", {
        method: "POST",
        body: JSON.stringify({ name: "Another Business", category: "Retail" })
    });

    assert.equal(response.status, 409);
    assert.equal((await response.json()).success, false);
});

test("public business listing and details expose only active businesses", async (t) => {
    t.mock.method(Business, "find", async (filter) => {
        assert.deepEqual(filter, { isActive: true });
        return [makeBusiness()];
    });
    t.mock.method(Business, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: businessId, isActive: true });
        return makeBusiness();
    });

    const listResponse = await request(t, "/api/businesses", { token: null });
    const listBody = await listResponse.json();
    const detailsResponse = await request(t, `/api/businesses/${businessId}`, { token: null });
    const detailsBody = await detailsResponse.json();

    assert.equal(listResponse.status, 200);
    assert.equal(listBody.businesses.length, 1);
    assert.equal(listBody.businesses[0].ownerId, undefined);
    assert.equal(detailsResponse.status, 200);
    assert.equal(detailsBody.business.id, businessId);
});

test("owner business lookup identifies only the authenticated owner's business", async (t) => {
    let business = makeBusiness();
    t.mock.method(Business, "findOne", async (filter) => {
        assert.deepEqual(filter, { ownerId });
        return business;
    });

    const existing = await request(t, "/api/businesses/mine");
    assert.equal(existing.status, 200);
    assert.equal((await existing.json()).business.id, businessId);

    business = null;
    const missing = await request(t, "/api/businesses/mine");
    assert.equal(missing.status, 200);
    assert.equal((await missing.json()).business, null);

    const unauthenticated = await request(t, "/api/businesses/mine", { token: null });
    assert.equal(unauthenticated.status, 401);

    const staffRequest = await request(t, "/api/businesses/mine", {
        token: makeToken(staffId, "staff")
    });
    assert.equal(staffRequest.status, 403);
});

test("business updates are limited to the owning user", async (t) => {
    let saved = 0;
    let owner = otherOwnerId;
    const business = makeBusiness();
    business.ownerId = owner;
    business.save = async () => {
        saved += 1;
    };
    t.mock.method(Business, "findById", async () => business);

    const denied = await request(t, `/api/businesses/${businessId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Clinic" })
    });
    assert.equal(denied.status, 403);
    assert.equal(saved, 0);

    owner = ownerId;
    business.ownerId = owner;
    const allowed = await request(t, `/api/businesses/${businessId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Clinic" })
    });
    const body = await allowed.json();
    assert.equal(allowed.status, 200);
    assert.equal(body.business.name, "Updated Clinic");
    assert.equal(saved, 1);
});

test("business creation rejects client owner IDs, invalid IDs, and staff access", async (t) => {
    t.mock.method(Business, "findOne", async () => null);
    t.mock.method(Business, "create", async () => {
        assert.fail("Invalid or unauthorized requests must not create businesses");
    });

    const ownerSpoof = await request(t, "/api/businesses", {
        method: "POST",
        body: JSON.stringify({
            name: "WaitWise Clinic",
            category: "Healthcare",
            ownerId: otherOwnerId
        })
    });
    assert.equal(ownerSpoof.status, 400);

    const invalidId = await request(t, "/api/businesses/not-an-object-id");
    assert.equal(invalidId.status, 400);

    const staffRequest = await request(t, "/api/businesses", {
        token: makeToken(ownerId, "staff"),
        method: "POST",
        body: JSON.stringify({ name: "WaitWise Clinic", category: "Healthcare" })
    });
    assert.equal(staffRequest.status, 403);
});

test("service creation derives its business, rejects duplicate names, and enforces active ownership", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness());
    let duplicate = false;
    t.mock.method(Service, "findOne", () =>
        collationQuery(duplicate ? makeService() : null)
    );
    let created;
    t.mock.method(Service, "create", async (data) => {
        created = data;
        return makeService(data);
    });

    const createResponse = await request(t, `/api/businesses/${businessId}/services`, {
        method: "POST",
        body: JSON.stringify({ name: "Consultation", averageServiceMinutes: 30 })
    });
    assert.equal(createResponse.status, 201);
    assert.equal(created.businessId.toString(), businessId);
    assert.equal((await createResponse.json()).service.businessId, businessId);

    duplicate = true;
    const duplicateResponse = await request(t, `/api/businesses/${businessId}/services`, {
        method: "POST",
        body: JSON.stringify({ name: "consultation", averageServiceMinutes: 25 })
    });
    assert.equal(duplicateResponse.status, 409);
});

test("service creation rejects invalid data, IDs, and inactive businesses", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness({ isActive: false }));

    const invalidId = await request(t, "/api/businesses/nope/services", {
        method: "POST",
        body: JSON.stringify({ name: "Consultation", averageServiceMinutes: 30 })
    });
    assert.equal(invalidId.status, 400);

    const invalidDuration = await request(t, `/api/businesses/${businessId}/services`, {
        method: "POST",
        body: JSON.stringify({ name: "Consultation", averageServiceMinutes: 0 })
    });
    assert.equal(invalidDuration.status, 400);

    const inactiveBusiness = await request(t, `/api/businesses/${businessId}/services`, {
        method: "POST",
        body: JSON.stringify({ name: "Consultation", averageServiceMinutes: 30 })
    });
    assert.equal(inactiveBusiness.status, 403);
});

test("public service listing returns active services only", async (t) => {
    t.mock.method(Business, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: businessId, isActive: true });
        return makeBusiness();
    });
    t.mock.method(Service, "find", async (filter) => {
        assert.deepEqual(filter, { businessId, isActive: true });
        return [makeService()];
    });

    const response = await request(
        t,
        `/api/businesses/${businessId}/services`,
        { token: null }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.services.length, 1);
    assert.equal(body.services[0].id, serviceId);
});

test("owner can update a service and a different owner cannot", async (t) => {
    let saved = 0;
    const service = makeService({
        save: async () => {
            saved += 1;
        }
    });
    t.mock.method(Service, "findById", async () => service);
    let owner = otherOwnerId;
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: owner }));
    t.mock.method(Service, "findOne", () => collationQuery(null));

    const denied = await request(t, `/api/services/${serviceId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Consultation" })
    });
    assert.equal(denied.status, 403);
    assert.equal(saved, 0);

    owner = ownerId;
    const allowed = await request(t, `/api/services/${serviceId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Consultation" })
    });
    const body = await allowed.json();
    assert.equal(allowed.status, 200);
    assert.equal(body.service.name, "Updated Consultation");
    assert.equal(saved, 1);
});

test("service deletion soft-deletes and enforces ownership", async (t) => {
    let saved = 0;
    const service = makeService({
        save: async () => {
            saved += 1;
        }
    });
    t.mock.method(Service, "findById", async () => service);
    t.mock.method(Business, "findById", async () => makeBusiness());

    const response = await request(t, `/api/services/${serviceId}`, {
        method: "DELETE"
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(service.isActive, false);
    assert.equal(body.service.isActive, false);
    assert.equal(saved, 1);
});

test("service updates validate object IDs and reject unauthorized service deletion", async (t) => {
    const invalidId = await request(t, "/api/services/not-valid", {
        method: "PATCH",
        body: JSON.stringify({ averageServiceMinutes: 0 })
    });
    assert.equal(invalidId.status, 400);

    let saved = 0;
    const service = makeService({
        save: async () => {
            saved += 1;
        }
    });
    t.mock.method(Service, "findById", async () => service);
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    const denied = await request(t, `/api/services/${serviceId}`, {
        method: "DELETE"
    });

    assert.equal(denied.status, 403);
    assert.equal(saved, 0);
});

test("business owner creates a staff member with a hashed password and safe response", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(User, "findOne", async (filter) => {
        assert.deepEqual(filter, { email: "staff@example.com" });
        return null;
    });

    let created;
    t.mock.method(User, "create", async (data) => {
        created = { _id: staffId, ...data };
        return created;
    });

    const response = await request(t, `/api/businesses/${businessId}/staff`, {
        method: "POST",
        body: JSON.stringify({
            name: " New Staff ",
            email: "STAFF@example.com",
            password: "StaffPassword123"
        })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(created.name, "New Staff");
    assert.equal(created.email, "staff@example.com");
    assert.equal(created.role, "staff");
    assert.equal(created.businessId, businessId);
    assert.equal(
        await bcrypt.compare("StaffPassword123", created.password),
        true
    );
    assert.deepEqual(body.staff, {
        id: staffId,
        name: "New Staff",
        email: "staff@example.com"
    });
    assert.equal(body.staff.password, undefined);
});

test("staff creation rejects duplicate emails and client-controlled role or business IDs", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(User, "findOne", async () => ({ _id: staffId }));
    t.mock.method(User, "create", async () => {
        assert.fail("Invalid or duplicate staff must not be created");
    });

    const duplicate = await request(t, `/api/businesses/${businessId}/staff`, {
        method: "POST",
        body: JSON.stringify({
            name: "Staff",
            email: "staff@example.com",
            password: "StaffPassword123"
        })
    });
    assert.equal(duplicate.status, 409);

    const roleOverride = await request(t, `/api/businesses/${businessId}/staff`, {
        method: "POST",
        body: JSON.stringify({
            name: "Staff",
            email: "other@example.com",
            password: "StaffPassword123",
            role: "owner"
        })
    });
    assert.equal(roleOverride.status, 400);
});

test("business owner lists only safe staff details belonging to that business", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness());
    t.mock.method(User, "find", (filter) => {
        assert.deepEqual(filter, { businessId, role: "staff" });
        return {
            select: async (fields) => {
                assert.equal(fields, "name email");
                return [{
                    _id: staffId,
                    name: "Staff Name",
                    email: "staff@example.com",
                    password: "secret-hash",
                    role: "staff",
                    businessId
                }];
            }
        };
    });

    const response = await request(t, `/api/businesses/${businessId}/staff`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.staff, [{
        id: staffId,
        name: "Staff Name",
        email: "staff@example.com"
    }]);
});

test("staff management rejects unauthenticated, non-owner, and foreign-business access", async (t) => {
    t.mock.method(Business, "findById", async () => makeBusiness({ ownerId: otherOwnerId }));
    t.mock.method(User, "findOne", async () => {
        assert.fail("Unauthorized users must not reach staff lookup");
    });
    t.mock.method(User, "find", async () => {
        assert.fail("Unauthorized users must not list staff");
    });

    const unauthenticated = await request(t, `/api/businesses/${businessId}/staff`, {
        token: null
    });
    assert.equal(unauthenticated.status, 401);

    const staffRole = await request(t, `/api/businesses/${businessId}/staff`, {
        token: makeToken(staffId, "staff")
    });
    assert.equal(staffRole.status, 403);

    const foreignBusiness = await request(t, `/api/businesses/${businessId}/staff`, {
        method: "POST",
        body: JSON.stringify({
            name: "Staff",
            email: "staff@example.com",
            password: "StaffPassword123"
        })
    });
    assert.equal(foreignBusiness.status, 403);
});
