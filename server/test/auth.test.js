import assert from "node:assert/strict";
import { after, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../src/models/User.js";
import app from "../src/app.js";

const testSecret = "waitwise-auth-test-secret";
const previousSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = testSecret;

after(() => {
    if (previousSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = previousSecret;
    }
});

const startServer = async () => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    return {
        url: `http://127.0.0.1:${server.address().port}/api/auth`,
        close: () => new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        })
    };
};

const request = async (t, path, options = {}) => {
    const server = await startServer();
    t.after(server.close);
    return fetch(`${server.url}${path}`, {
        ...options,
        headers: {
            "content-type": "application/json",
            ...options.headers
        }
    });
};

const ownerData = {
    name: "WaitWise Owner",
    email: "OWNER@example.com",
    password: "SafePassword123"
};
const ownerId = "507f1f77bcf86cd799439011";

test("registration creates an owner with a hash and never returns the password", async (t) => {
    t.mock.method(User, "findOne", async () => null);
    let savedUser;
    t.mock.method(User, "create", async (data) => {
        savedUser = { _id: ownerId, ...data };
        return savedUser;
    });

    const response = await request(t, "/register", {
        method: "POST",
        body: JSON.stringify(ownerData)
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(savedUser.email, "owner@example.com");
    assert.equal(savedUser.role, "owner");
    assert.notEqual(savedUser.password, ownerData.password);
    assert.equal(await bcrypt.compare(ownerData.password, savedUser.password), true);
    assert.equal(body.user.password, undefined);
    assert.equal(body.user.id, ownerId);
});

test("registration rejects staff role input and invalid data", async (t) => {
    t.mock.method(User, "findOne", async () => null);
    t.mock.method(User, "create", async () => {
        assert.fail("Invalid registration must not create a user");
    });

    const response = await request(t, "/register", {
        method: "POST",
        body: JSON.stringify({ ...ownerData, email: "not-an-email", role: "staff" })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.some((error) => error.field === "role"));
    assert.ok(body.errors.some((error) => error.field === "email"));
});

test("registration rejects duplicate email addresses", async (t) => {
    t.mock.method(User, "findOne", async () => ({ _id: "existing" }));
    t.mock.method(User, "create", async () => {
        assert.fail("Duplicate registration must not create a user");
    });

    const response = await request(t, "/register", {
        method: "POST",
        body: JSON.stringify(ownerData)
    });

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
        success: false,
        message: "Email already registered"
    });
});

test("registration handles duplicate emails created concurrently", async (t) => {
    t.mock.method(User, "findOne", async () => null);
    t.mock.method(User, "create", async () => {
        throw Object.assign(new Error("duplicate key"), { code: 11000 });
    });

    const response = await request(t, "/register", {
        method: "POST",
        body: JSON.stringify(ownerData)
    });

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
        success: false,
        message: "Email already registered"
    });
});

test("login verifies the password and returns a signed token with safe user details", async (t) => {
    const passwordHash = await bcrypt.hash(ownerData.password, 4);
    t.mock.method(User, "findOne", async () => ({
        _id: ownerId,
        name: ownerData.name,
        email: "owner@example.com",
        password: passwordHash,
        role: "owner"
    }));

    const response = await request(t, "/login", {
        method: "POST",
        body: JSON.stringify({ email: ownerData.email, password: ownerData.password })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.user.password, undefined);
    assert.deepEqual(
        (({ id, role }) => ({ id, role }))(jwt.verify(body.token, testSecret)),
        { id: ownerId, role: "owner" }
    );
});

test("login rejects invalid credentials with a generic response", async (t) => {
    const passwordHash = await bcrypt.hash(ownerData.password, 4);
    t.mock.method(User, "findOne", async () => ({
        password: passwordHash
    }));

    const response = await request(t, "/login", {
        method: "POST",
        body: JSON.stringify({ email: ownerData.email, password: "WrongPassword" })
    });

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
        success: false,
        message: "Invalid email or password"
    });
});

test("current-user route rejects missing/invalid tokens and returns safe user details for valid tokens", async (t) => {
    const missingTokenResponse = await request(t, "/me");
    assert.equal(missingTokenResponse.status, 401);

    const invalidTokenResponse = await request(t, "/me", {
        headers: { authorization: "Bearer invalid-token" }
    });
    assert.equal(invalidTokenResponse.status, 401);

    t.mock.method(User, "findById", () => ({
        select: async () => ({
            _id: ownerId,
            name: ownerData.name,
            email: "owner@example.com",
            role: "owner"
        })
    }));
    const token = jwt.sign(
        { id: ownerId, role: "owner" },
        testSecret,
        { algorithm: "HS256" }
    );
    const validTokenResponse = await request(t, "/me", {
        headers: { authorization: `bearer ${token}` }
    });
    const body = await validTokenResponse.json();

    assert.equal(validTokenResponse.status, 200);
    assert.equal(body.user.id, ownerId);
    assert.equal(body.user.password, undefined);
});
