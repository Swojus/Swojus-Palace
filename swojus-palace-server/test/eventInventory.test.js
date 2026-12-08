const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("../app");
const Event = require("../models/Event");
const User = require("../models/User");

const jwtSecret =
  process.env.JWT_SECRET || "change_this_super_secret_or_set_in_env";

afterEach(() => {
  jest.restoreAllMocks();
});

function authenticate(roleId = 2) {
  const userId = new mongoose.Types.ObjectId();
  jest.spyOn(User, "findById").mockReturnValue({
    select: jest.fn().mockResolvedValue({ _id: userId }),
  });
  return jwt.sign({ userId, roleId }, jwtSecret);
}

function authenticateManager() {
  return authenticate(2);
}

function getLocalDateKey(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

test("check-in adds the mattress inventory item to existing events", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkin`)
    .set("Authorization", `Bearer ${authenticateManager()}`)
    .send({ issuedCounts: { mattress: 2 } });

  expect(response.statusCode).toBe(200);
  expect(response.body.inventory).toContainEqual(
    expect.objectContaining({
      id: "mattress",
      name: "Mattress",
      issuedQty: 2,
    }),
  );
  expect(event.save).toHaveBeenCalled();
});

test("check-out adds the mattress inventory item to legacy events", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    eventDate: getLocalDateKey(-1),
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkout`)
    .set("Authorization", `Bearer ${authenticateManager()}`)
    .send({ returnedCounts: { mattress: 1 } });

  expect(response.statusCode).toBe(200);
  expect(response.body.inventory).toContainEqual(
    expect.objectContaining({
      id: "mattress",
      name: "Mattress",
      returnedQty: 1,
    }),
  );
  expect(event.save).toHaveBeenCalled();
});

test("check-out is allowed the day after the event", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    eventDate: getLocalDateKey(-1),
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkout`)
    .set("Authorization", `Bearer ${authenticateManager()}`)
    .send({ returnedCounts: {} });

  expect(response.statusCode).toBe(200);
  expect(event.completed).toBe(true);
  expect(event.save).toHaveBeenCalled();
});

test("check-out is rejected before the event date", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    eventDate: getLocalDateKey(1),
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkout`)
    .set("Authorization", `Bearer ${authenticateManager()}`)
    .send({ returnedCounts: {} });

  expect(response.statusCode).toBe(400);
  expect(response.body.error).toBe(
    "Cannot complete checkout before the event date.",
  );
  expect(event.save).not.toHaveBeenCalled();
});

test("manager check-out is rejected more than one day after the event", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    eventDate: getLocalDateKey(-2),
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkout`)
    .set("Authorization", `Bearer ${authenticateManager()}`)
    .send({ returnedCounts: {} });

  expect(response.statusCode).toBe(403);
  expect(response.body.error).toBe(
    "Admin approval is required for checkout after the day following the event.",
  );
  expect(event.save).not.toHaveBeenCalled();
});

test("admin can check out more than one day after the event", async () => {
  const eventId = new mongoose.Types.ObjectId();
  const event = {
    _id: eventId,
    eventDate: getLocalDateKey(-2),
    inventory: [],
    save: jest.fn().mockResolvedValue(),
  };
  jest.spyOn(Event, "findById").mockResolvedValue(event);

  const response = await request(app)
    .post(`/api/events/${eventId}/checkout`)
    .set("Authorization", `Bearer ${authenticate(1)}`)
    .send({ returnedCounts: {} });

  expect(response.statusCode).toBe(200);
  expect(event.completed).toBe(true);
  expect(event.save).toHaveBeenCalled();
});
