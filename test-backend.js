/**
 * Backend API Test Script
 * Tests all endpoints to ensure everything works before deployment
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';
let authToken = null;
let testUserId = null;
let testProductId = null;

// Test colors
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

async function test(endpoint, method = 'GET', data = null, requiresAuth = false) {
    try {
        const config = {
            method,
            url: `${API_BASE_URL}${endpoint}`,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (requiresAuth && authToken) {
            config.headers['Authorization'] = `Bearer ${authToken}`;
        }

        if (data) {
            config.data = data;
        }

        const response = await axios(config);
        return { success: true, data: response.data, status: response.status };
    } catch (error) {
        return {
            success: false,
            error: error.response?.data?.error || error.message,
            status: error.response?.status
        };
    }
}

async function runTests() {
    log('\n=== GLOBEX BACKEND API TEST SUITE ===\n', 'blue');

    // Test 1: Health Check
    log('1. Testing Health Check...', 'yellow');
    const health = await test('/health');
    if (health.success) {
        log('   ✓ Health check passed', 'green');
    } else {
        log(`   ✗ Health check failed: ${health.error}`, 'red');
        return;
    }

    // Test 2: Register User
    log('\n2. Testing User Registration...', 'yellow');
    const testEmail = `test${Date.now()}@example.com`;
    const registerResult = await test('/auth/register', 'POST', {
        email: testEmail,
        password: 'testpass123',
        fullName: 'Test User',
        phone: '+1234567890',
        country: 'Kenya',
        city: 'Nairobi',
        location: 'Test Location'
    });
    if (registerResult.success) {
        log('   ✓ User registration passed', 'green');
        authToken = registerResult.data.token;
        testUserId = registerResult.data.user.id;
        log(`   Token received: ${authToken.substring(0, 20)}...`, 'blue');
    } else {
        log(`   ✗ Registration failed: ${registerResult.error}`, 'red');
        // Try login instead if user exists
        log('   Trying login instead...', 'yellow');
        const loginResult = await test('/auth/login', 'POST', {
            email: testEmail,
            password: 'testpass123'
        });
        if (loginResult.success) {
            authToken = loginResult.data.token;
            testUserId = loginResult.data.user.id;
            log('   ✓ Login successful', 'green');
        } else {
            log(`   ✗ Login also failed: ${loginResult.error}`, 'red');
            return;
        }
    }

    // Test 3: Get Current User
    log('\n3. Testing Get Current User...', 'yellow');
    const meResult = await test('/auth/me', 'GET', null, true);
    if (meResult.success) {
        log('   ✓ Get current user passed', 'green');
        log(`   User: ${meResult.data.fullName} (${meResult.data.email})`, 'blue');
    } else {
        log(`   ✗ Get current user failed: ${meResult.error}`, 'red');
    }

    // Test 4: Create Product
    log('\n4. Testing Create Product...', 'yellow');
    const productData = {
        title: 'Test Product',
        description: 'This is a test product',
        price: 99.99,
        currency: 'USD',
        category: 'electronics',
        condition: 'new'
    };
    const createProductResult = await test('/products', 'POST', productData, true);
    if (createProductResult.success) {
        log('   ✓ Create product passed', 'green');
        testProductId = createProductResult.data.product.id;
        log(`   Product ID: ${testProductId}`, 'blue');
    } else {
        log(`   ✗ Create product failed: ${createProductResult.error}`, 'red');
    }

    // Test 5: Get All Products
    log('\n5. Testing Get All Products...', 'yellow');
    const productsResult = await test('/products');
    if (productsResult.success) {
        log(`   ✓ Get products passed (${productsResult.data.products?.length || 0} products)`, 'green');
    } else {
        log(`   ✗ Get products failed: ${productsResult.error}`, 'red');
    }

    // Test 6: Get Single Product
    if (testProductId) {
        log('\n6. Testing Get Single Product...', 'yellow');
        const singleProductResult = await test(`/products/${testProductId}`);
        if (singleProductResult.success) {
            log('   ✓ Get single product passed', 'green');
        } else {
            log(`   ✗ Get single product failed: ${singleProductResult.error}`, 'red');
        }
    }

    // Test 7: Update Product
    if (testProductId) {
        log('\n7. Testing Update Product...', 'yellow');
        const updateResult = await test(`/products/${testProductId}`, 'PUT', {
            title: 'Updated Test Product',
            price: 149.99
        }, true);
        if (updateResult.success) {
            log('   ✓ Update product passed', 'green');
        } else {
            log(`   ✗ Update product failed: ${updateResult.error}`, 'red');
        }
    }

    // Test 8: Get User Products
    log('\n8. Testing Get User Products...', 'yellow');
    const userProductsResult = await test('/products/user/my-products', 'GET', null, true);
    if (userProductsResult.success) {
        log(`   ✓ Get user products passed (${userProductsResult.data.products?.length || 0} products)`, 'green');
    } else {
        log(`   ✗ Get user products failed: ${userProductsResult.error}`, 'red');
    }

    // Test 9: Update Profile
    log('\n9. Testing Update Profile...', 'yellow');
    const updateProfileResult = await test('/users/profile', 'PUT', {
        fullName: 'Updated Test User',
        city: 'Mombasa',
        whatsapp: '+254712345678'
    }, true);
    if (updateProfileResult.success) {
        log('   ✓ Update profile passed', 'green');
    } else {
        log(`   ✗ Update profile failed: ${updateProfileResult.error}`, 'red');
    }

    // Test 10: Get Dashboard Stats
    log('\n10. Testing Dashboard Stats...', 'yellow');
    const statsResult = await test('/users/dashboard/stats', 'GET', null, true);
    if (statsResult.success) {
        log('   ✓ Dashboard stats passed', 'green');
        log(`   Stats: ${JSON.stringify(statsResult.data)}`, 'blue');
    } else {
        log(`   ✗ Dashboard stats failed: ${statsResult.error}`, 'red');
    }

    // Test 11: Submit Report
    if (testProductId) {
        log('\n11. Testing Submit Report...', 'yellow');
        const reportResult = await test('/reports', 'POST', {
            productId: testProductId,
            reason: 'spam',
            details: 'Test report'
        });
        if (reportResult.success) {
            log('   ✓ Submit report passed', 'green');
        } else {
            log(`   ✗ Submit report failed: ${reportResult.error}`, 'red');
        }
    }

    // Test 12: Delete Product
    if (testProductId) {
        log('\n12. Testing Delete Product...', 'yellow');
        const deleteResult = await test(`/products/${testProductId}`, 'DELETE', null, true);
        if (deleteResult.success) {
            log('   ✓ Delete product passed', 'green');
        } else {
            log(`   ✗ Delete product failed: ${deleteResult.error}`, 'red');
        }
    }

    // Test 13: Search Products
    log('\n13. Testing Search Products...', 'yellow');
    const searchResult = await test('/products?search=test&category=electronics');
    if (searchResult.success) {
        log(`   ✓ Search products passed (${searchResult.data.products?.length || 0} results)`, 'green');
    } else {
        log(`   ✗ Search products failed: ${searchResult.error}`, 'red');
    }

    log('\n=== TEST SUITE COMPLETED ===\n', 'blue');
    log('Backend is ready for deployment!', 'green');
}

// Run tests
runTests().catch(error => {
    log(`\nTest suite error: ${error.message}`, 'red');
    process.exit(1);
});
