
const sql = require("mssql/msnodesqlv8");

const config = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,

    driver: "ODBC Driver 18 for SQL Server",

    options: {
        trustedConnection: true,
        trustServerCertificate: true
    },

    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

let poolPromise;

async function conectarBanco() {
    if (!poolPromise) {
        poolPromise = sql.connect(config).catch((erro) => {
            poolPromise = null;
            throw erro;
        });
    }

    return poolPromise;
}

module.exports = {
    sql,
    conectarBanco
};
