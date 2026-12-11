const test = require("node:test")
const assert = require("node:assert/strict")
const request = require("supertest")

const { app } = require("../index")
const User = require("../models/user.model")
const Company = require("../models/company.model")
const Job = require("../models/job.model")
const Application = require("../models/application.model")
const { bootstrapAdmin } = require("../config/bootstrap-admin.js")
const { updateProfile } = require("../controllers/auth.controller.js")

test("health endpoint responds successfully", async () => {
    const response = await request(app).get("/api/health")
    assert.equal(response.status, 200)
    assert.deepEqual(response.body, { status: "ok" })
})

test("unknown routes return a JSON 404", async () => {
    const response = await request(app).get("/api/not-a-route")
    assert.equal(response.status, 404)
    assert.equal(response.body.message, "Route not found")
})

test("protected company route rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/companies/me")
    assert.equal(response.status, 401)
})

test("company approval list rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/companies/admin/unverified")
    assert.equal(response.status, 401)
})

test("company approval action rejects unauthenticated requests", async () => {
    const response = await request(app)
        .patch("/api/companies/507f1f77bcf86cd799439011/verify")
    assert.equal(response.status, 401)
})

test("auth session endpoint rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/auth/me")
    assert.equal(response.status, 401)
})

test("profile CV update only accepts HTTP(S) URLs and can clear the URL", async () => {
    const invoke = async (cv) => {
        const req = {
            body: { cv },
            user: {
                _id: "507f1f77bcf86cd799439011",
                name: "Ada Lovelace",
                email: "ada@example.com",
                role: "candidate",
                cv: "https://example.com/old-cv.pdf",
                save: async function () {}
            }
        }
        let statusCode
        let responseBody
        const res = {
            status(code) {
                statusCode = code
                return this
            },
            json(body) {
                responseBody = body
                return this
            }
        }

        await updateProfile(req, res)
        return { statusCode, responseBody, user: req.user }
    }

    const missing = await invoke(undefined)
    assert.equal(missing.statusCode, 400)

    const invalidScheme = await invoke("javascript:alert(1)")
    assert.equal(invalidScheme.statusCode, 400)

    const invalidUrl = await invoke("not a URL")
    assert.equal(invalidUrl.statusCode, 400)

    const validUrl = "https://example.com/cv.pdf"
    const updated = await invoke(validUrl)
    assert.equal(updated.statusCode, 200)
    assert.equal(updated.user.cv, validUrl)
    assert.equal(updated.responseBody.user.cv, validUrl)

    const cleared = await invoke("")
    assert.equal(cleared.statusCode, 200)
    assert.equal(cleared.user.cv, "")
})

test("signout clears the access-token cookie", async () => {
    const response = await request(app).post("/api/auth/signout")
    assert.equal(response.status, 200)
    assert.match(response.headers["set-cookie"][0], /access_token=;/)
})

test("admin bootstrap requires a configured strong password", async () => {
    const previousEmail = process.env.ADMIN_EMAIL
    const previousPassword = process.env.ADMIN_PASSWORD
    delete process.env.ADMIN_EMAIL
    delete process.env.ADMIN_PASSWORD

    try {
        await assert.rejects(bootstrapAdmin(), /ADMIN_EMAIL and ADMIN_PASSWORD must be set/)
        process.env.ADMIN_EMAIL = "admin@example.com"
        process.env.ADMIN_PASSWORD = "too-short"
        await assert.rejects(bootstrapAdmin(), /ADMIN_PASSWORD must be at least 16 characters/)
    } finally {
        if (previousEmail === undefined) delete process.env.ADMIN_EMAIL
        else process.env.ADMIN_EMAIL = previousEmail
        if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD
        else process.env.ADMIN_PASSWORD = previousPassword
    }
})

test("job search validates its keyword", async () => {
    const response = await request(app).get("/api/jobs/search")
    assert.equal(response.status, 400)
    assert.equal(response.body.message, "Search keyword is required")
})

test("user model normalizes and validates required fields", async () => {
    const user = new User({
        name: "  Ada Lovelace  ",
        email: "  ADA@EXAMPLE.COM ",
        password: "hashed-password",
        role: "candidate"
    })
    await user.validate()
    assert.equal(user.name, "Ada Lovelace")
    assert.equal(user.email, "ada@example.com")
    assert.equal(User.schema.path("password").options.select, false)

    const invalid = new User({
        name: "A",
        email: "not-an-email",
        password: "",
        role: "owner"
    })
    await assert.rejects(() => invalid.validate(), (error) => error.name === "ValidationError")
})

test("company model requires an owner", async () => {
    const company = new Company({ name: "Example" })
    await assert.rejects(() => company.validate(), (error) => error.name === "ValidationError")
})

test("job model rejects negative salary and invalid job type", async () => {
    const job = new Job({
        title: "Developer",
        description: "Build APIs",
        postedBy: "507f1f77bcf86cd799439011",
        type: "invalid",
        salary: { min: -1, max: 100 }
    })
    await assert.rejects(() => job.validate(), (error) => error.name === "ValidationError")
})

test("application model enforces one application per job and candidate", () => {
    const indexes = Application.schema.indexes()
    assert.ok(indexes.some(([fields, options]) =>
        fields.job === 1 &&
        fields.candidate === 1 &&
        options.unique === true
    ))
})
