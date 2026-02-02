
const mongoose = require("mongoose")
require("dotenv").config();

async function connectDB(){

    try {
        const URL = process.env.MONGO_URI;
       
        const connect = await mongoose.connect(URL)
        console.log("📦 Payment DB connected");
    }
    catch (err){
        console.error("❌ DB connection failed");
        console.error(err.message);
    }
}

module.exports = {connectDB}