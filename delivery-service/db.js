
const mongoose = require("mongoose")
require("dotenv").config()


async function connectDB() {
    
    try{
        const URL = process.env.MONGO_URI
        await mongoose.connect(URL)
        console.log("🚚 Delivery DB connected");
    }
    catch(err){
       console.log("failed to connect 🚚 Delivery DB ")
    }
}

module.exports = {connectDB}