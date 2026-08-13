const { Pinecone } = require('@pinecone-database/pinecone')

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

const chatgptindex = pc.index("chat-gpt-clone");

let createMemory = async({vectors,metadata,messageId})=>{
    await chatgptindex.upsert({
        records:[{
        id: messageId,
        values: vectors,
        metadata: metadata || {}
    }]})

}

async function queryMemory({querryVector, limit = 10 , metadata}) {
    const hasFilter = metadata && Object.keys(metadata).length > 0;

    const data = await chatgptindex.query({
    vector: querryVector,
    topK: limit,
    filter: hasFilter ? metadata : undefined,
    includeMetadata: true,
    })

    return data.matches

}

module.exports = {createMemory,queryMemory}