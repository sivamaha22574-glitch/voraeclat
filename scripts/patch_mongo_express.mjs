import { Client } from 'ssh2';

const conn = new Client();
conn.on('ready', () => {
  const patchScript = `
    echo "=== 1. Convert string dates to BSON Date in MongoDB ==="
    docker exec voraeclat-mongodb mongosh voraeclat --eval '
      db.orders.find().forEach(o => {
        let update = {};
        if (typeof o.createdAt === "string") {
          update.createdAt = new Date(o.createdAt);
        }
        if (typeof o.invoiceDate === "string") {
          update.invoiceDate = new Date(o.invoiceDate);
        }
        if (Object.keys(update).length > 0) {
          db.orders.updateOne({ _id: o._id }, { $set: update });
          print("Updated dates for order " + o.orderId);
        }
      });
      print("Date conversion complete.");
    '

    echo "=== 2. Patch mongo-express collection.js ==="
    docker exec voraeclat-mongodb echo "mongodb ready"

    # Patch default sort in collection.js
    docker exec voraeclat-mongo-express node -e '
      const fs = require("fs");
      const file = "/app/lib/routes/collection.js";
      let code = fs.readFileSync(file, "utf8");

      // Set default sort to { _id: -1 }
      if (!code.includes("return { _id: -1 };")) {
        code = code.replace(
          "const sort = req.query.sort || {};",
          "const sort = req.query.sort || {};\\n    if (Object.keys(sort).length === 0) { return { _id: -1 }; }"
        );
      }

      // Prioritize readable columns
      if (!code.includes("const priorityCols =")) {
        code = code.replace(
          "columns = _.uniq(columns.flat());",
          "const rawCols = _.uniq(columns.flat());\\n      const priorityCols = [\\"_id\\", \\"orderId\\", \\"createdAt\\", \\"customerName\\", \\"customerMobile\\", \\"customerEmail\\", \\"totalAmount\\", \\"status\\", \\"invoiceNumber\\"];\\n      columns = [...priorityCols.filter(c => rawCols.includes(c)), ...rawCols.filter(c => !priorityCols.includes(c))];"
        );
      }

      fs.writeFileSync(file, code);
      console.log("Successfully patched collection.js in mongo-express");
    '

    echo "=== 3. Restart voraeclat-mongo-express container ==="
    docker restart voraeclat-mongo-express
  `;

  conn.exec(patchScript, (err, stream) => {
    if (err) throw err;
    stream.on('data', d => process.stdout.write(d));
    stream.stderr.on('data', d => process.stderr.write(d));
    stream.on('close', (code) => {
      console.log('Patch finished with code:', code);
      conn.end();
      process.exit(code || 0);
    });
  });
}).connect({
  host: '103.181.21.153',
  port: 22,
  username: 'saravanan',
  password: '86404519',
  readyTimeout: 60000
});
