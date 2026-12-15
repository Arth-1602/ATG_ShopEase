const Product = require("../models/Product");
const { CATEGORIES } = require("../seed/seedData");
const { isValidObjectId } = require("../utils/validators");

async function listProducts(req, res, next) {
  try {
    const search = String(req.query.search || "").trim();
    const category = String(req.query.category || "").trim().toLowerCase();
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== "" ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== "" ? Number(req.query.maxPrice) : null;
    const sort = String(req.query.sort || "featured");
    const featuredOnly = req.query.featured === "true";
    const newOnly = req.query.isNew === "true";

    const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || "9", 10) || 9));

    const filter = { isActive: true };

    if (category && category !== "all") {
      filter.categoryId = category;
    }

    if (featuredOnly) {
      filter.featured = true;
    }

    if (newOnly) {
      filter.isNewArrival = true;
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    if ((minPrice !== null && !Number.isNaN(minPrice)) || (maxPrice !== null && !Number.isNaN(maxPrice))) {
      filter.price = {};
      if (minPrice !== null && !Number.isNaN(minPrice) && minPrice >= 0) {
        filter.price.$gte = minPrice;
      }
      if (maxPrice !== null && !Number.isNaN(maxPrice) && maxPrice >= 0) {
        filter.price.$lte = maxPrice;
      }
      if (Object.keys(filter.price).length === 0) {
        delete filter.price;
      }
    }

    let sortObj = { featured: -1, createdAt: -1 };
    switch (sort) {
      case "price-asc":
        sortObj = { price: 1 };
        break;
      case "price-desc":
        sortObj = { price: -1 };
        break;
      case "name-asc":
        sortObj = { name: 1 };
        break;
      case "newest":
        sortObj = { isNewArrival: -1, createdAt: -1 };
        break;
      case "featured":
      default:
        sortObj = { featured: -1, createdAt: -1 };
        break;
    }

    const total = await Product.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);

    const products = await Product.find(filter)
      .sort(sortObj)
      .skip((safePage - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      ok: true,
      products,
      pagination: {
        total,
        page: safePage,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getProductById(req, res, next) {
  try {
    const idOrSlug = String(req.params.id || "").trim();
    const query = isValidObjectId(idOrSlug)
      ? { _id: idOrSlug, isActive: true }
      : { $or: [{ sku: idOrSlug }, { slug: idOrSlug }], isActive: true };

    const product = await Product.findOne(query).lean();
    if (!product) {
      return res.status(404).json({ ok: false, message: "Product not found or unavailable." });
    }

    const related = await Product.find({
      isActive: true,
      categoryId: product.categoryId,
      _id: { $ne: product._id },
    })
      .limit(4)
      .lean();

    res.json({ ok: true, product, related });
  } catch (err) {
    next(err);
  }
}

async function listCategories(_req, res, next) {
  try {
    const counts = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));

    const categories = CATEGORIES.map((cat) => ({
      ...cat,
      productCount: countMap[cat.id] || 0,
    }));

    res.json({ ok: true, categories });
  } catch (err) {
    next(err);
  }
}

module.exports = { listProducts, getProductById, listCategories };
