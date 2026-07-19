export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";
import path from "path";
import fs from "fs/promises";
export async function POST(req) {
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    await validateServerToken();

    // Parse JSON data
    const data = await req.json();

    // Extract fields from JSON data
    const {
      employee_id,
      name,
      phone,
      alternative_phone,
      emergency_number,
      designation,
      office_id,
      department_id,
      salary,
      joining_date,
      address,
      dob,
      nid,
      bb_routing_no,
      bank_account_name,
      bank_account_no,
      is_active,
      is_deleted,
      updated_by,
      created_by,
    } = data;

    // Validate and convert integer fields
    const isActive = is_active ? parseInt(is_active, 10) : 0;
    const isDeleted = is_deleted ? parseInt(is_deleted, 10) : 0;
    const updatedBy = updated_by ? parseInt(updated_by, 10) : null;
    const createdBy = created_by ? parseInt(created_by, 10) : null;

    if (
      isNaN(isActive) ||
      isNaN(isDeleted) ||
      (updatedBy !== null && isNaN(updatedBy)) ||
      (createdBy !== null && isNaN(createdBy))
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid integer value for one of the fields.",
      });
    }

    // Validate and convert decimal fields
    const salaryValue = salary ? parseFloat(salary) : null;
    if (salary !== "" && isNaN(salaryValue)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid decimal value for salary.",
      });
    }

    // Validate and convert date fields
    const joiningDate =
      joining_date && joining_date !== "" && !isNaN(Date.parse(joining_date))
        ? new Date(joining_date)
        : null;
    const dobDate =
      dob && dob !== "" && !isNaN(Date.parse(dob)) ? new Date(dob) : null;

    // Prepare SQL insert query
    const insertQuery = `INSERT INTO users (
                          employee_id,
                          name,
                          phone,
                          alternative_phone,
                          emergency_number,
                          designation,
                          office_id,
                          department_id,
                          salary,
                          joining_date, 
                          address,
                          dob,
                          nid,
                          bb_routing_no,
                          bank_account_name,
                          bank_account_no,
                          is_active,
                          is_deleted,
                          updated_by,
                          created_by
                        ) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    // Execute insert
    const [result] = await db.execute(insertQuery, [
      employee_id || null,
      name || null,
      phone || null,
      alternative_phone || null,
      emergency_number || null,
      designation || null,
      office_id || null,
      department_id || null,
      salaryValue,
      joiningDate,
      address || null,
      dobDate,
      nid || null,
      bb_routing_no || null,
      bank_account_name || null,
      bank_account_no || null,
      isActive,
      isDeleted,
      updatedBy,
      createdBy,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "User created successfully",
      userId: result.insertId,
    });
  } catch (error) {
    console.error("User creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the user.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

export async function GET(req) {
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    await validateServerToken();

    // Extract query parameters
    const { searchParams } = new URL(req.url);
    const route = searchParams.get("route");
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const userId = searchParams.get("user_id"); // Keep as string, will convert later
    const name = searchParams.get("name"); // Keep as string, will convert later
    const user_name = searchParams.get("user_name"); // Keep as string, will convert later
    const access_type_id = searchParams.get("access_type_id"); // Keep as string, will convert later
    const phone = searchParams.get("phone"); // Keep as string, will convert later
    const no_access = searchParams.get("no_access"); // Keep as string, will convert later
    const is_active = searchParams.get("is_active");
    const designation = searchParams.get("designation");
    const office_id = searchParams.get("office_id");
    const department_id = searchParams.get("department_id");
    const fetchAll = searchParams.get("fetchAll") === "true";
    const limit = 10;
    const offset = (page - 1) * limit;

    // Ensure pagination params are valid
    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    if (route === "designations") {
      // Handle GET request for designations
      let query = `
        SELECT 
          id, name 
        FROM designation 
        WHERE is_deleted = 0
      `;

      // Execute the query
      const [data] = await db.query(query);

      return NextResponse.json({
        status: 200,
        success: true,
        designations: data,
      });
    } else {
      // Handle GET request for users
      let query = `
        SELECT 
    u.id, 
    u.employee_id, 
    a.name AS access_role,
    a.id as access_type_id,
    uar.user_name, 
    u.name, 
    u.email, 
    u.picture, 
    u.salary,
    u.joining_date,
    u.phone, 
    u.alternative_phone, 
    u.emergency_number, 
    u.designation,
    d.name AS designation_name, -- Fetching designation name
    d.payroll_serial_no AS designation_payroll_serial_no,
    u.office_id,
    o.name AS office_name,
    u.department_id,
    di.name AS department_name,
    di.payroll_serial_no AS department_payroll_serial_no,
    u.address, 
    u.dob, 
    u.nid, 
    u.nid_picture, 
    u.marital_status, 
    u.bb_routing_no, 
    u.bank_account_name, 
    u.bank_account_no, 
    u.is_active, 
    u.is_deleted, 
    u.updated_by, 
    u.created_by, 
    u.updated_at, 
    u.created_at, 
    (SELECT COUNT(*) FROM users WHERE is_deleted = 0) AS total 
FROM users u
LEFT JOIN designation d ON u.designation = d.id 
LEFT JOIN offices o ON u.office_id = o.id
LEFT JOIN department_info di ON u.department_id = di.id
LEFT JOIN user_access_role uar ON uar.user_id = u.id
LEFT JOIN access a ON a.id = uar.access_type_id
WHERE u.is_deleted = 0
      `;

      let queryParams = [];

      // Add user filtering if userId is provided
      if (userId) {
        query += ` AND u.id = ?`;
        queryParams.push(userId);
      }
      // Add name filtering if name is provided
      if (name) {
        query += ` AND LOWER(u.name) LIKE LOWER(?)`;
        queryParams.push(`%${name}%`);
      }
      // Add user name filtering if name is provided
      if (user_name) {
        query += ` AND LOWER(uar.user_name) LIKE LOWER(?)`;
        queryParams.push(`%${user_name}%`);
      }
      // Add user name filtering if name is provided
      if (access_type_id) {
        query += ` AND a.id = ?`;
        queryParams.push(Number(access_type_id));
      }
      // Add user name filtering if name is provided
      if (phone) {
        query += ` AND LOWER(u.phone) LIKE LOWER(?)`;
        queryParams.push(`%${phone}%`);
      }
      // Add name filtering if name is provided
      if (no_access) {
        query += ` AND uar.user_name IS null`;
      }
      if (is_active !== null && is_active !== undefined && is_active !== '') {
        query += ` AND u.is_active = ?`;
        queryParams.push(Number(is_active));
      }
      if (designation) {
        query += ` AND u.designation = ?`;
        queryParams.push(Number(designation));
      }
      if (office_id) {
        query += ` AND u.office_id = ?`;
        queryParams.push(Number(office_id));
      }
      if (department_id) {
        query += ` AND u.department_id = ?`;
        queryParams.push(Number(department_id));
      }

      query += ` ORDER BY u.id DESC`;
      if (!fetchAll) {
        query += ` LIMIT ? OFFSET ?`;
        queryParams.push(limit, offset);
      }

      // Execute the query with parameters
      const [rows] = await db.query(query, queryParams);

      return NextResponse.json({
        status: 200,
        success: true,
        members: rows,
      });
    }
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching data.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json(
        {
          status: 401,
          success: false,
          message: clientValidation.message,
        },
        { status: 401 }
      );
    }

    // Validate the server token
    try {
      await validateServerToken();
    } catch (tokenError) {
      console.error("Server token validation error:", tokenError);
      return NextResponse.json(
        {
          status: 403,
          success: false,
          message: "Server token validation failed",
        },
        { status: 403 }
      );
    }

    // Parse form data
    const formData = await req.formData();
    console.log("Form data1111:", formData);

    // Extract fields from the form data
    const employee_id = formData.get("employee_id");
    const name = formData.get("name");
    const phone = formData.get("phone");
    const email = formData.get("email");
    const alternative_phone = formData.get("alternative_phone");
    const emergency_number = formData.get("emergency_number");
    const designation = formData.get("designation");
    const office_id = formData.get("office_id");
    const department_id = formData.get("department_id");
    const salary = formData.get("salary");
    const joining_date = formData.get("joining_date");
    const address = formData.get("address");
    const dob = formData.get("dob");
    const nid = formData.get("nid");
    const bb_routing_no = formData.get("bb_routing_no");
    const bank_account_name = formData.get("bank_account_name");
    const bank_account_no = formData.get("bank_account_no");
    const marital_status = formData.get("marital_status");
    const is_active = formData.get("is_active");
    const is_deleted = formData.get("is_deleted");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Handle profile picture upload
    const picture = formData.get("picture");

    // Ensure employee_id is provided for the update
    if (!employee_id) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "Employee ID is required for the update.",
        },
        { status: 400 }
      );
    }

    // Enhanced input validation and sanitization
    const sanitizeInput = {
      // Safe integer parsing
      parseInt: (value, defaultValue = 0) => {
        const parsed = parseInt(value, 10);
        return isNaN(parsed) ? defaultValue : parsed;
      },

      // Safe float parsing
      parseFloat: (value) => {
        const parsed = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
      },

      // Safe date parsing
      parseDate: (dateString) => {
        if (!dateString || dateString === "") return null;
        const parsedDate = new Date(dateString);
        return isNaN(parsedDate.getTime()) ? null : parsedDate;
      },
    };

    // Validated and sanitized inputs
    const isActive = sanitizeInput.parseInt(is_active);
    const isDeleted = sanitizeInput.parseInt(is_deleted);
    const updatedBy = updated_by
      ? sanitizeInput.parseInt(updated_by, null)
      : null;
    const createdBy = created_by
      ? sanitizeInput.parseInt(created_by, null)
      : null;
    const salaryValue = sanitizeInput.parseFloat(salary);
    const joiningDate = sanitizeInput.parseDate(joining_date);
    const dobDate = sanitizeInput.parseDate(dob);

    // Handle profile image file upload
    let profileImagePath = null;
    // Removed nidImagePath

    // Set up the directory for file uploads
    const uploadDir = path.join(process.cwd(), "public", "assets");
    await fs.mkdir(uploadDir, { recursive: true });

    // Process the profile picture if provided
    if (
      picture &&
      typeof picture === "string" &&
      picture.startsWith("data:image")
    ) {
      // Extract the mime type and base64 string
      const matches = picture.match(/^data:(image\/\w+);base64,(.+)$/);
      if (matches) {
        const mimeType = matches[1]; // e.g., image/jpeg
        const base64Data = matches[2];
        const extension = mimeType.split("/")[1]; // 'jpeg', 'png', etc.

        const profileImageName = `${Date.now()}_profile_${employee_id}.${extension}`;
        profileImagePath = `/assets/${profileImageName}`;
        const fullProfilePath = path.join(uploadDir, profileImageName);

        const buffer = Buffer.from(base64Data, "base64");
        await fs.writeFile(fullProfilePath, buffer);
      }
    }

    // Removed NID picture processing

    // Build the SET part of the SQL query dynamically
    let updateFields = [];
    let params = [];

    // Add regular fields
    if (name !== undefined) {
      updateFields.push("name = ?");
      params.push(name || null);
    }
    if (phone !== undefined) {
      updateFields.push("phone = ?");
      params.push(phone || null);
    }
    if (email !== undefined) {
      updateFields.push("email = ?");
      params.push(email || null);
    }
    if (alternative_phone !== undefined) {
      updateFields.push("alternative_phone = ?");
      params.push(alternative_phone || null);
    }
    if (emergency_number !== undefined) {
      updateFields.push("emergency_number = ?");
      params.push(emergency_number || null);
    }
    if (designation !== undefined) {
      updateFields.push("designation = ?");
      params.push(designation || null);
    }
    if (office_id !== undefined) {
      updateFields.push("office_id = ?");
      params.push(office_id || null);
    }
    if (department_id !== undefined) {
      updateFields.push("department_id = ?");
      params.push(department_id || null);
    }
    if (salary !== undefined) {
      updateFields.push("salary = ?");
      params.push(salaryValue);
    }
    if (joining_date !== undefined) {
      updateFields.push("joining_date = ?");
      params.push(joiningDate);
    }
    if (address !== undefined) {
      updateFields.push("address = ?");
      params.push(address || null);
    }
    if (dob !== undefined) {
      updateFields.push("dob = ?");
      params.push(dobDate);
    }
    if (nid !== undefined) {
      updateFields.push("nid = ?");
      params.push(nid || null);
    }
    if (bb_routing_no !== undefined) {
      updateFields.push("bb_routing_no = ?");
      params.push(bb_routing_no || null);
    }
    if (bank_account_name !== undefined) {
      updateFields.push("bank_account_name = ?");
      params.push(bank_account_name || null);
    }
    if (bank_account_no !== undefined) {
      updateFields.push("bank_account_no = ?");
      params.push(bank_account_no || null);
    }
    if (marital_status !== undefined) {
      updateFields.push("marital_status = ?");
      params.push(marital_status || null);
    }
    if (is_active !== undefined) {
      updateFields.push("is_active = ?");
      params.push(isActive);
    }
    if (is_deleted !== undefined) {
      updateFields.push("is_deleted = ?");
      params.push(isDeleted);
    }
    if (updated_by !== undefined) {
      updateFields.push("updated_by = ?");
      params.push(updatedBy);
    }
    if (created_by !== undefined) {
      updateFields.push("created_by = ?");
      params.push(createdBy);
    }

    // Add profile image field if file was uploaded
    if (profileImagePath) {
      updateFields.push("picture = ?");
      params.push(profileImagePath);
    }

    // Removed nidImagePath handling

    // Add updated_at timestamp
    updateFields.push("updated_at = CURRENT_TIMESTAMP");

    // Add WHERE clause parameter
    params.push(employee_id);

    // Check if there are any fields to update
    if (updateFields.length === 0) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "No fields provided for update.",
        },
        { status: 400 }
      );
    }

    // Prepare SQL update query
    const updateQuery = `
      UPDATE users 
      SET ${updateFields.join(", ")}
      WHERE employee_id = ?
    `;

    // Execute update
    const [result] = await db.execute(updateQuery, params);
    console.log("Update result:", params);
    console.log("Update result:", result);

    // Check if the user exists and was updated
    if (result.affectedRows === 0) {
      return NextResponse.json(
        {
          status: 404,
          success: false,
          message: "User not found or no changes made.",
        },
        { status: 404 }
      );
    }

    // Return success response
    return NextResponse.json(
      {
        status: 200,
        success: true,
        message: "User updated successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    // Comprehensive error logging and handling
    console.error("User update error:", error);

    // Differentiate error types
    if (error instanceof TypeError) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "Invalid form data format",
          error: error.message,
        },
        { status: 400 }
      );
    }

    // Generic server error
    return NextResponse.json(
      {
        status: 500,
        success: false,
        message: "An unexpected error occurred while updating the user.",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// export async function PUT(req) {
//   try {
//     // Validate the client request token
//     const clientValidation = isValidRequestFromClient(req);
//     if (!clientValidation.valid) {
//       return NextResponse.json({
//         status: 401,
//         success: false,
//         message: clientValidation.message,
//       });
//     }

//     // Validate the server token
//     await validateServerToken();

//     // Parse form data
//     const formData = await req.formData();

//     // Extract fields from form data
//     const { searchParams } = new URL(req.url);
//     const userId = parseInt(searchParams.get("id"));
//     if (!userId) {
//       return NextResponse.json({
//         status: 400,
//         success: false,
//         message: "User ID is required for updating.",
//       });
//     }

//     const fieldsToUpdate = {
//       employee_id: formData.get("employee_id"),
//       access_role: formData.get("access_role"),
//       name: formData.get("name"),
//       email: formData.get("email"),
//       password: formData.get("password"),
//       phone: formData.get("phone"),
//       alternative_phone: formData.get("alternative_phone"),
//       emergency_number: formData.get("emergency_number"),
//       designation: formData.get("designation"),
//       division: formData.get("division"),
//       district: formData.get("district"),
//       thana: formData.get("thana"),
//       country: formData.get("country"),
//       address: formData.get("address"),
//       dob: formData.get("dob"),
//       nid: formData.get("nid"),
//       marital_status: formData.get("marital_status"),
//       bb_routing_no: formData.get("bb_routing_no"),
//       bank_account_name: formData.get("bank_account_name"),
//       bank_account_no: formData.get("bank_account_no"),
//       is_active: formData.get("is_active"),
//       is_deleted: formData.get("is_deleted"),
//       updated_by: formData.get("updated_by"),
//     };

//     // Handle file uploads if provided
//     const uploadDir = path.join(process.cwd(), "public", "assets");
//     await fs.mkdir(uploadDir, { recursive: true });

//     const picture = formData.get("picture");
//     const nidPicture = formData.get("nid_picture");

//     if (picture && picture.size > 0) {
//       const pictureName = `${Date.now()}_${picture.name}`;
//       const picturePath = path.join(uploadDir, pictureName);
//       await fs.writeFile(picturePath, Buffer.from(await picture.arrayBuffer()));
//       fieldsToUpdate.picture = `/assets/${pictureName}`;
//     }

//     if (nidPicture && nidPicture.size > 0) {
//       const nidPictureName = `${Date.now()}_${nidPicture.name}`;
//       const nidPicturePath = path.join(uploadDir, nidPictureName);
//       await fs.writeFile(
//         nidPicturePath,
//         Buffer.from(await nidPicture.arrayBuffer())
//       );
//       fieldsToUpdate.nid_picture = `/assets/${nidPictureName}`;
//     }

//     // Prepare the SQL update query dynamically
//     const setClause = Object.keys(fieldsToUpdate)
//       .filter(
//         (key) =>
//           fieldsToUpdate[key] !== null && fieldsToUpdate[key] !== undefined
//       )
//       .map((key) => `${key} = ?`)
//       .join(", ");

//     const values = Object.values(fieldsToUpdate).filter(
//       (value) => value !== null && value !== undefined
//     );
//     values.push(userId); // Add user ID for the WHERE clause

//     const updateQuery = `UPDATE users SET ${setClause} WHERE id = ?`;

//     // Execute the update query
//     await db.execute(updateQuery, values);

//     // Return success response
//     return NextResponse.json({
//       status: 200,
//       success: true,
//       message: "User updated successfully",
//     });
//   } catch (error) {
//     console.error("User update error:", error);
//     return NextResponse.json({
//       status: 500,
//       success: false,
//       message: "An error occurred while updating the user.",
//       error: error instanceof Error ? error.message : "Unknown error",
//     });
//   }
// }

export async function DELETE(req) {
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    await validateServerToken();
    // Extract the user ID from the request parameters
    const { searchParams } = new URL(req.url);
    const userId = parseInt(searchParams.get("id"));

    // Construct the SQL query for deleting the user by ID
    const query = `
        UPDATE users SET is_deleted = 1 WHERE id = ?
      `;

    // Execute the query
    const [result] = await db.execute(query, [userId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "User not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    // Handle unexpected errors
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the user.",
      error: error.message,
    });
  }
}
