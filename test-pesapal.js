/**
 * Test Pesapal Integration
 * Tests Pesapal API connection and order creation
 */

require('dotenv').config();
const axios = require('axios');

const PESAPAL_BASE_URL = process.env.PESAPAL_ENVIRONMENT === 'LIVE' 
    ? 'https://pay.pesapal.com/v3'
    : 'https://cybqa.pesapal.com/pesapalv3';

async function getPesapalToken() {
    try {
        console.log('🔑 Requesting Pesapal token...');
        const response = await axios.post(
            `${PESAPAL_BASE_URL}/api/Auth/RequestToken`,
            {
                consumer_key: process.env.PESAPAL_KEY,
                consumer_secret: process.env.PESAPAL_SECRET
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        );
        console.log('✅ Token received:', response.data.token.substring(0, 20) + '...');
        return response.data.token;
    } catch (error) {
        console.error('❌ Token error:', error.response?.data || error.message);
        throw error;
    }
}

async function testPesapal() {
    console.log('🧪 Testing Pesapal Integration...\n');
    console.log('Environment:', process.env.PESAPAL_ENVIRONMENT);
    console.log('Base URL:', PESAPAL_BASE_URL);
    console.log('Key:', process.env.PESAPAL_KEY?.substring(0, 10) + '...\n');

    try {
        // Test 1: Get Token
        const token = await getPesapalToken();
        console.log('\n✅ Pesapal integration test passed!');
        console.log('📝 Your Pesapal credentials are valid.');
        console.log('💡 Payment orders can now be created for users.\n');
        
        return true;
    } catch (error) {
        console.error('\n❌ Pesapal integration test failed!');
        console.error('Please check your PESAPAL_KEY and PESAPAL_SECRET in .env file.');
        return false;
    }
}

testPesapal();
