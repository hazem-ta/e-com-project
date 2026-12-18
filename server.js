const path = require("path");
const jsonServer = require("json-server");
const auth = require("json-server-auth");

const app = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, "db.json"));
const middlewares = jsonServer.defaults({
  static: __dirname,
  bodyParser: true
});

app.use((req, res, next) => {
  if (
    req.path === "/db.json" ||
    req.path === "/server.js" ||
    req.path.startsWith("/package")
  ) {
    return res.status(403).send("Forbidden");
  }
  next();
});

app.db = router.db;
app.use(middlewares);
app.use(auth);
app.use(router);

const PORT = process.env.PORT || 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
