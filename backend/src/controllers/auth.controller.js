const express = require("express")
const bcrypt = require("bcryptjs")
const User = require("../models/user.model")
const jsonWebToken = require('jsonwebtoken')
const registerController = async (req, res) => {
    try {
        const { firstname, lastname, email, password } = req.body

        fullname = { firstname: firstname, lastname: lastname }

        const isExists = await User.findOne({ email })
        if (isExists) {
            return res.status(409).json({ message: "user already exists" })
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        console.log(hashedPassword)

        const user = await User.create({ fullname, email, password: hashedPassword })

        const token = await jsonWebToken.sign({ id: user._id }, process.env.JWT_SECRET)

        res.cookie('token', token, {
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            maxAge:7 * 24 * 60 * 60 * 1000
        });

        res.status(200).json({ message: "user registerd sucessful", user:{
            email: user.email, fullname : user.fullname
        } })
    } catch (err) {
        console.log(err)
        res.status(500).json({ message: "some error occoured" })
    }


}

const loginController = async (req,res)=>{
    try{

        const {email,password} = req.body
        
        const isExists = await User.findOne({email})
        
        if(!isExists){
            return  res.status(401).json({message: "invalid email"})
        }
        
        const isPasswordCorrect = await bcrypt.compare(password,isExists.password)
        
        if(!isPasswordCorrect){
            return res.status(401).json({message: "inccorect password"})
        }
        
        const token = jsonWebToken.sign({id: isExists._id},process.env.JWT_SECRET)
        
        res.cookie(
            "token",
            token,{
                httpOnly: true,
                secure: false,
                sameSite: 'lax',
                maxAge: 7 * 24 * 60 * 60 *1000
            }
        ).json({
            message: "user login sucessful",
            user: {
                email: isExists.email,
                fullname: isExists.fullname
            }
        })
        
    }catch(err){
        res.status(500).json({message: "some error occured"})
    }
        
}

module.exports = { registerController,loginController }