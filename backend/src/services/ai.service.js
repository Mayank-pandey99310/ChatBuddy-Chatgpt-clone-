const { GoogleGenAI } = require("@google/genai");
const userModel = require("../models/user.model");

const ai = new GoogleGenAI({});

const generateResponce= async(prompt,previousInteractionId,relevantMemories)=>{

    const interaction = await ai.interactions.create({
        model: "gemini-3.5-flash",
        system_instruction: relevantMemories.length
    ? `You have access to relevant memories from past conversations with this user. Use them only if helpful, don't force it:\n${relevantMemories
        .map(m => m.metadata?.text)
        .filter(Boolean)
        .join("\n")}`
    : undefined,
    input: prompt,
    previous_interaction_id: previousInteractionId,
    generation_config: {
    thinking_level: "medium",
    },
  
    });
    
    return {text :interaction.output_text,
        id: interaction.id 
    };
}

const generateEmbanding = async (prompt)=>{
    const response = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: prompt,
        config: { outputDimensionality: 768 },
    });
    return response.embeddings[0].values
}

module.exports = {generateResponce,generateEmbanding}