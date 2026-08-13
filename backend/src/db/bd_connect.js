const mongoose = require("mongoose")

async function dbConnect() {
     mongoose.connect(process.env.DB_URL)
    .then(()=>{
        console.log("connected to Data Base")
    }).catch((err)=>{
        console.log(err)
    })
}

module.exports = dbConnect;