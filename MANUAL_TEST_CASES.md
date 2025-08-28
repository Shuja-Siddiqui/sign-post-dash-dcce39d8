# Sign Post Dashboard - Complete Manual Test Cases

## Table of Contents
1. [Test Environment Setup](#test-environment-setup)
2. [Authentication Tests](#authentication-tests)
3. [User Role Tests](#user-role-tests)
4. [Dashboard Tests](#dashboard-tests)
5. [Job Management Tests](#job-management-tests)
6. [Territory Management Tests](#territory-management-tests)
7. [Feature Planning Tests](#feature-planning-tests)
8. [Database API Tests](#database-api-tests)
9. [Edge Functions Tests](#edge-functions-tests)
10. [Integration Tests](#integration-tests)
11. [Performance Tests](#performance-tests)
12. [Security Tests](#security-tests)

---

## Test Environment Setup

### Prerequisites
- Access to the application URL
- Demo user credentials (provided below)
- Browser with developer tools enabled
- Network connectivity

### Demo User Credentials
- **Admin**: `admin@demo.com` / `demo123`
- **Agent**: `agent@demo.com` / `demo123`
- **Installer**: `installer@demo.com` / `demo123`
- **Maker**: `maker@demo.com` / `demo123`

### Test Data URLs
- **Main Application**: `/`
- **Feature Planning**: `/feature-planning`
- **Database Tests**: `/test-db-and-flow` (Public Route)

---

## Authentication Tests

### TC-AUTH-001: Login with Valid Credentials
**Objective**: Verify successful login with valid credentials
**Prerequisites**: User account exists in the system
**Steps**:
1. Navigate to the login page
2. Enter valid email: `admin@demo.com`
3. Enter valid password: `demo123`
4. Click "Login" button
5. Verify redirection to dashboard

**Expected Result**: 
- User is logged in successfully
- Redirected to appropriate dashboard based on role
- No error messages displayed

**Test Data**: Use demo credentials above

---

### TC-AUTH-002: Login with Invalid Credentials
**Objective**: Verify error handling for invalid credentials
**Steps**:
1. Navigate to the login page
2. Enter invalid email: `invalid@example.com`
3. Enter invalid password: `wrongpassword`
4. Click "Login" button

**Expected Result**: 
- Error message displayed
- User remains on login page
- No unauthorized access granted

---

### TC-AUTH-003: User Registration Flow
**Objective**: Test new user registration
**Steps**:
1. Navigate to registration page
2. Fill in required fields:
   - Name: `Test User`
   - Email: `testuser@example.com`
   - Password: `testpass123`
   - Company: `Test Company`
   - Phone: `123-456-7890`
   - Role: Select appropriate role
3. Click "Register" button
4. Check for confirmation

**Expected Result**: 
- User account created successfully
- Confirmation message displayed
- Profile entry created in database

---

### TC-AUTH-004: Logout Functionality
**Objective**: Verify user can logout successfully
**Prerequisites**: User is logged in
**Steps**:
1. Click on user profile/menu
2. Select "Logout" option
3. Confirm logout action

**Expected Result**: 
- User is logged out
- Session cleared
- Redirected to login page

---

## User Role Tests

### TC-ROLE-001: Admin Dashboard Access
**Objective**: Verify admin users have full system access
**Prerequisites**: Login as admin user
**Steps**:
1. Login with admin credentials
2. Verify dashboard elements visible:
   - All installer statistics
   - System-wide performance metrics
   - User management options
   - Priority alerts section
3. Test navigation to all sections

**Expected Result**: 
- Admin dashboard loads with all features
- All sections accessible
- No permission errors

---

### TC-ROLE-002: Agent Dashboard Access
**Objective**: Verify agent users can access agent-specific features
**Prerequisites**: Login as agent user
**Steps**:
1. Login with agent credentials
2. Verify dashboard shows:
   - Job posting capabilities
   - Active jobs monitoring
   - Territory management
3. Test job creation functionality
4. Verify access restrictions

**Expected Result**: 
- Agent dashboard loads correctly
- Can create and manage jobs
- Cannot access admin-only features

---

### TC-ROLE-003: Installer Dashboard Access
**Objective**: Verify installer users can access installer-specific features
**Prerequisites**: Login as installer user
**Steps**:
1. Login with installer credentials
2. Verify dashboard shows:
   - Available jobs
   - Accepted jobs
   - Schedule management
   - Route optimization
3. Test job acceptance workflow
4. Test scheduling functionality

**Expected Result**: 
- Installer dashboard loads correctly
- Can view and accept jobs
- Route optimization works
- Cannot access other role features

---

### TC-ROLE-004: Maker Dashboard Access
**Objective**: Verify maker users have appropriate access
**Prerequisites**: Login as maker user
**Steps**:
1. Login with maker credentials
2. Verify dashboard functionality
3. Test available features for maker role
4. Verify access restrictions

**Expected Result**: 
- Maker dashboard loads correctly
- Appropriate features accessible
- Role-based restrictions enforced

---

## Dashboard Tests

### TC-DASH-001: Dashboard Loading Performance
**Objective**: Verify dashboard loads within acceptable time
**Steps**:
1. Login with any user role
2. Measure dashboard load time
3. Check for loading indicators
4. Verify all components render

**Expected Result**: 
- Dashboard loads within 3 seconds
- Loading indicators shown during load
- All components render without errors

**Performance Benchmark**: < 3 seconds for complete load

---

### TC-DASH-002: Real-time Updates
**Objective**: Test real-time data updates on dashboard
**Prerequisites**: Multiple users or test data changes
**Steps**:
1. Open dashboard in multiple tabs/browsers
2. Create/modify data in one instance
3. Verify updates appear in other instances
4. Check update frequency

**Expected Result**: 
- Data updates appear across instances
- Updates occur within reasonable time
- No data inconsistencies

---

### TC-DASH-003: Responsive Design
**Objective**: Verify dashboard works on different screen sizes
**Steps**:
1. Test dashboard on desktop (1920x1080)
2. Test on tablet size (768x1024)
3. Test on mobile size (375x667)
4. Verify all elements are accessible

**Expected Result**: 
- Layout adapts to screen size
- All functionality accessible
- No horizontal scrolling on mobile
- Touch interactions work on mobile

---

## Job Management Tests

### TC-JOB-001: Create New Job (Agent)
**Objective**: Test job creation functionality for agents
**Prerequisites**: Login as agent user
**Steps**:
1. Navigate to job creation form
2. Fill in job details:
   - Property Address: `123 Test St, Test City, TS 12345`
   - Sign Type: `For Sale`
   - Priority: `High`
   - Payment Amount: `50`
   - Deadline: Future date
   - Special Instructions: `Handle with care`
3. Submit job
4. Verify job appears in available jobs list

**Expected Result**: 
- Job created successfully
- Appears in available jobs
- All details saved correctly
- Confirmation message shown

---

### TC-JOB-002: Accept Job (Installer)
**Objective**: Test job acceptance workflow for installers
**Prerequisites**: Available jobs exist, login as installer
**Steps**:
1. Navigate to available jobs list
2. Select a job to view details
3. Click "Accept Job" button
4. Verify job moves to accepted jobs
5. Check job status updates

**Expected Result**: 
- Job accepted successfully
- Moved to installer's accepted jobs
- Status updated to "pending"
- Original job removed from available list

---

### TC-JOB-003: Schedule Job (Installer)
**Objective**: Test job scheduling functionality
**Prerequisites**: Installer has accepted jobs
**Steps**:
1. Navigate to accepted jobs
2. Select an unscheduled job
3. Choose schedule date and time
4. Add any scheduling notes
5. Save schedule
6. Verify job appears in schedule view

**Expected Result**: 
- Job scheduled successfully
- Date/time saved correctly
- Job appears in daily schedule
- Status updated to "scheduled"

---

### TC-JOB-004: Complete Job (Installer)
**Objective**: Test job completion workflow
**Prerequisites**: Installer has scheduled jobs
**Steps**:
1. Navigate to scheduled jobs
2. Start job execution
3. Add completion notes
4. Upload photos (if required)
5. Mark job as complete
6. Verify completion record created

**Expected Result**: 
- Job marked as completed
- Completion record created
- Photos uploaded successfully
- Status updated to "completed"

---

### TC-JOB-005: Job History and Tracking
**Objective**: Verify job history and status tracking
**Steps**:
1. Create a job (as agent)
2. Accept job (as installer)
3. Schedule job (as installer)
4. Complete job (as installer)
5. Check job history at each step
6. Verify status transitions

**Expected Result**: 
- Complete job lifecycle tracked
- Status changes logged
- History accessible to relevant users
- Audit trail maintained

---

## Territory Management Tests

### TC-TERR-001: View Territories
**Objective**: Test territory viewing functionality
**Steps**:
1. Navigate to territory management
2. View list of territories
3. Check territory details
4. Verify map integration (if available)

**Expected Result**: 
- Territories list loads correctly
- Details displayed accurately
- Map shows territory boundaries
- No loading errors

---

### TC-TERR-002: Installer Territory Assignment
**Objective**: Test assigning territories to installers
**Prerequisites**: Admin access, installer users exist
**Steps**:
1. Login as admin
2. Navigate to territory management
3. Select an installer
4. Assign territory to installer
5. Verify assignment saved
6. Check installer can see assigned territory

**Expected Result**: 
- Territory assigned successfully
- Assignment visible to installer
- Installer sees relevant jobs for territory
- Assignment can be modified

---

## Feature Planning Tests

### TC-FEAT-001: Feature Planning Dashboard Access
**Objective**: Verify feature planning module loads correctly
**Steps**:
1. Navigate to `/feature-planning`
2. Verify page loads without errors
3. Check all components render
4. Test basic interactions

**Expected Result**: 
- Feature planning page loads
- All components visible
- No JavaScript errors
- Interactive elements responsive

---

### TC-FEAT-002: Add New Feature Request
**Objective**: Test adding new feature requests
**Steps**:
1. Navigate to feature planning
2. Click "Add Feature" button
3. Fill in feature details:
   - Name: `Test Feature`
   - Description: `This is a test feature`
   - Priority: `High`
   - Category: `Enhancement`
4. Save feature
5. Verify it appears in the list

**Expected Result**: 
- Feature added successfully
- Appears in correct category
- All details saved
- Can be edited/deleted

---

## Database API Tests

### TC-DB-001: Database Connectivity Test
**Objective**: Verify all database connections work
**Steps**:
1. Navigate to `/test-db-and-flow`
2. Click "Run All Tests" button
3. Monitor test results for database connections
4. Verify all tables accessible

**Expected Result**: 
- All database tables accessible
- No connection errors
- Appropriate permissions enforced
- Tests complete successfully

**Use the automated test page for detailed results**

---

### TC-DB-002: Database Functions Test
**Objective**: Test all stored procedures and functions
**Steps**:
1. On `/test-db-and-flow` page
2. Click "Test Database Functions"
3. Monitor function execution results
4. Verify return values are correct

**Expected Result**: 
- All functions execute without errors
- Return appropriate data
- Performance within acceptable limits
- No database locks or conflicts

---

### TC-DB-003: RLS (Row Level Security) Test
**Objective**: Verify row-level security policies work correctly
**Prerequisites**: Multiple user accounts with different roles
**Steps**:
1. Login with different user roles
2. Attempt to access data from each role
3. Verify users can only see their own data
4. Test data modification permissions

**Expected Result**: 
- Users see only authorized data
- Unauthorized access blocked
- Data modifications restricted appropriately
- No data leakage between users

---

## Edge Functions Tests

### TC-EDGE-001: Edge Functions Connectivity
**Objective**: Test all edge functions are accessible
**Steps**:
1. Navigate to `/test-db-and-flow`
2. Run edge function tests
3. Verify function responses
4. Check function execution times

**Expected Result**: 
- All edge functions accessible
- Functions return appropriate responses
- Execution times within limits
- No timeout errors

---

### TC-EDGE-002: Demo Users Creation Function
**Objective**: Test demo users creation edge function
**Steps**:
1. Call `create-demo-users` edge function
2. Verify demo users are created
3. Test login with demo credentials
4. Verify user profiles created

**Expected Result**: 
- Demo users created successfully
- Can login with demo credentials
- User profiles populated correctly
- No duplicate user errors

---

### TC-EDGE-003: Google Maps Integration
**Objective**: Test Google Maps API integration
**Steps**:
1. Test `get-google-maps-key` function
2. Verify maps load on relevant pages
3. Test address geocoding
4. Test route optimization features

**Expected Result**: 
- Maps API key retrieved
- Maps load correctly
- Address geocoding works
- Route optimization functional

---

## Integration Tests

### TC-INT-001: End-to-End Job Workflow
**Objective**: Test complete job workflow from creation to completion
**Participants**: Agent, Installer
**Steps**:
1. Agent creates new job
2. Installer accepts job
3. Installer schedules job
4. Installer completes job
5. Verify all data updates correctly

**Expected Result**: 
- Complete workflow functions correctly
- Data consistency maintained
- All users see appropriate updates
- No data loss or corruption

---

### TC-INT-002: Multi-User Concurrent Access
**Objective**: Test system with multiple simultaneous users
**Prerequisites**: Multiple browser sessions or users
**Steps**:
1. Login multiple users simultaneously
2. Perform various actions concurrently
3. Monitor system performance
4. Check for data conflicts

**Expected Result**: 
- System handles concurrent users
- No performance degradation
- Data integrity maintained
- No deadlocks or conflicts

---

### TC-INT-003: Real-time Notifications
**Objective**: Test real-time notification system (if implemented)
**Steps**:
1. Perform actions that should trigger notifications
2. Verify notifications appear for relevant users
3. Test notification timing
4. Verify notification content accuracy

**Expected Result**: 
- Notifications trigger correctly
- Appear for appropriate users only
- Timing is near real-time
- Content is accurate and helpful

---

## Performance Tests

### TC-PERF-001: Page Load Time
**Objective**: Measure and verify page load times
**Tools**: Browser developer tools, network tab
**Steps**:
1. Clear browser cache
2. Navigate to each main page
3. Measure load time using dev tools
4. Record results

**Expected Results**:
- Home page: < 2 seconds
- Dashboard: < 3 seconds
- Feature planning: < 2 seconds
- Database test page: < 2 seconds

---

### TC-PERF-002: Database Query Performance
**Objective**: Test database query response times
**Steps**:
1. Use `/test-db-and-flow` page
2. Monitor query execution times
3. Test with various data volumes
4. Identify slow queries

**Expected Result**: 
- Most queries < 500ms
- Large data queries < 2 seconds
- No timeout errors
- Acceptable performance under load

---

### TC-PERF-003: Memory Usage
**Objective**: Monitor application memory usage
**Tools**: Browser developer tools, memory tab
**Steps**:
1. Monitor memory usage during normal operation
2. Perform various actions
3. Check for memory leaks
4. Verify garbage collection

**Expected Result**: 
- Memory usage remains stable
- No memory leaks detected
- Garbage collection functioning
- No browser crashes

---

## Security Tests

### TC-SEC-001: Authentication Security
**Objective**: Test authentication security measures
**Steps**:
1. Test SQL injection in login fields
2. Test XSS attacks in input fields
3. Verify password security requirements
4. Test session timeout

**Expected Result**: 
- SQL injection blocked
- XSS attacks prevented
- Strong password requirements enforced
- Sessions timeout appropriately

---

### TC-SEC-002: Authorization Testing
**Objective**: Verify proper authorization controls
**Steps**:
1. Attempt to access unauthorized pages directly
2. Try to access other users' data
3. Test API endpoint permissions
4. Verify role-based access controls

**Expected Result**: 
- Unauthorized access blocked
- Users can only access their data
- API endpoints properly secured
- Role permissions enforced

---

### TC-SEC-003: Data Validation
**Objective**: Test input validation and sanitization
**Steps**:
1. Test various input fields with:
   - Special characters
   - Very long strings
   - Empty values
   - Invalid formats
2. Verify proper error handling

**Expected Result**: 
- Invalid input rejected
- Appropriate error messages shown
- No system crashes
- Data integrity maintained

---

## Test Execution Guidelines

### Before Testing
1. Ensure test environment is clean
2. Verify demo data is available
3. Clear browser cache and cookies
4. Have multiple browsers ready for multi-user tests

### During Testing
1. Document all steps taken
2. Record any unexpected behavior
3. Take screenshots of errors
4. Note performance measurements

### After Testing
1. Document all results
2. Report any bugs found
3. Verify bug fixes work
4. Update test cases as needed

### Bug Reporting Template
```
Bug ID: BUG-YYYY-MM-DD-###
Title: Brief description
Severity: Critical/High/Medium/Low
Steps to Reproduce:
1. Step 1
2. Step 2
3. Step 3
Expected Result: What should happen
Actual Result: What actually happened
Environment: Browser, OS, etc.
Screenshots: Attach if relevant
```

---

## Test Data Requirements

### User Accounts Needed
- Admin user with full permissions
- Agent user with job creation rights
- Installer user with job acceptance rights
- Maker user with appropriate permissions

### Sample Data Needed
- Various job types and priorities
- Multiple territories with different zip codes
- Test addresses for geocoding
- Sample completion records

### Database State
- Clean database for fresh tests
- Sample data for existing functionality tests
- Performance test data for load testing

---

## Automated Testing Support

The `/test-db-and-flow` page provides automated testing for:
- Database connectivity
- API functionality
- Edge function accessibility
- Basic integration tests

Use this page to quickly verify system health before manual testing.

---

## Success Criteria

### Overall System Health
- All test cases pass without critical failures
- Performance meets specified benchmarks
- Security tests show no vulnerabilities
- User experience is smooth and intuitive

### Acceptance Criteria
- 95% of test cases pass
- No critical security issues
- Performance within acceptable limits
- User workflows complete successfully

---

*This test plan should be executed regularly, especially after any system updates or changes.*