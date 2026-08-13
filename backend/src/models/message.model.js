const mongoose = require("mongoose")

const messageSchema = mongoose.Schema({
    user:{
            type:mongoose.Schema.Types.ObjectId,
            ref:"user",
            required:true
        },
    chat:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"chat",
        required:true
    },
    content:{
        type:String,
        required:true
    },
    role:{
        type:String,
        enum: ["user","model"],
        required: true
    }

},{
    timestamps:true
})

const messageModel = mongoose.model('message',messageSchema)
module.exports = messageModel