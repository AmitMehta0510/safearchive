const express = require("express");
const { globalSearch } = require("../controllers/searchController");

const searchRouter = express.Router();

// GET /search?q=term&type=repositories|code|users|issues&page=1&limit=10
searchRouter.get("/search", globalSearch);

module.exports = searchRouter;
