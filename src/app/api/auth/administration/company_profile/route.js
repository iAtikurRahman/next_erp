export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import path from "path";
import fs from "fs/promises";

export async function POST(req) {
  let logoPath = null; // Declare logoPath at function scope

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

    // Parse form data (since we're handling file uploads)
    const formData = await req.formData();
    console.log("Form Data:", formData);
    console.log("Form Data Entries:", formData.entries());

    // Extract company information from form data
    const company_name = formData.get("company_name");
    const owner_name = formData.get("owner_name");
    const address = formData.get("address");
    const website = formData.get("website");
    const established_date = formData.get("established_date");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");
    const phones = formData.get("phones");
    const emails = formData.get("emails");
    const logoFile = formData.get("logo");

    // Validate and convert integer fields
    const updatedBy = updated_by ? parseInt(updated_by, 10) : null;
    const createdBy = created_by ? parseInt(created_by, 10) : null;

    if (
      (updatedBy !== null && isNaN(updatedBy)) ||
      (createdBy !== null && isNaN(createdBy))
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid integer value for user ID fields.",
      });
    }

    // Validate and convert date field
    const establishedDate =
      established_date &&
      established_date !== "" &&
      !isNaN(Date.parse(established_date))
        ? new Date(established_date)
        : null;

    // Handle logo file upload
    if (logoFile && logoFile instanceof File) {
      try {
        const uploadsDir = path.join(
          process.cwd(),
          "public",
          "uploads",
          "company-logos"
        );
        await fs.mkdir(uploadsDir, { recursive: true });

        const fileExtension = path.extname(logoFile.name);
        const fileName = `company_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 15)}${fileExtension}`;
        const filePath = path.join(uploadsDir, fileName);

        const arrayBuffer = await logoFile.arrayBuffer();
        const buffer = new Uint8Array(arrayBuffer);
        await fs.writeFile(filePath, buffer);

        logoPath = `/uploads/company-logos/${fileName}`;
      } catch (fileError) {
        console.error("File upload error:", fileError);
        return NextResponse.json({
          status: 500,
          success: false,
          message: "Failed to upload logo file.",
        });
      }
    }

    // Parse phone numbers and emails from JSON strings
    let phoneData = [];
    let emailData = [];

    try {
      if (phones && phones !== "undefined") {
        phoneData = JSON.parse(phones);
      }
      if (emails && emails !== "undefined") {
        emailData = JSON.parse(emails);
      }
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid JSON format for phones or emails.",
      });
    }

    // Helper function to validate and clean email addresses
    const validateAndCleanEmail = (email) => {
      if (!email || typeof email !== "string") return null;

      // Remove common prefixes that shouldn't be in emails
      let cleanEmail = email
        .trim()
        .replace(/^www\./, "") // Remove www. prefix
        .replace(/^http:\/\//, "") // Remove http:// prefix
        .replace(/^https:\/\//, ""); // Remove https:// prefix

      // Basic email validation regex
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(cleanEmail)) {
        console.warn(`Invalid email format: ${email} -> ${cleanEmail}`);
        return null;
      }

      // Check length (assuming your DB column has a reasonable limit like 255 chars)
      if (cleanEmail.length > 255) {
        console.warn(`Email too long: ${cleanEmail}`);
        return null;
      }

      return cleanEmail;
    };

    // Helper function to validate phone numbers
    const validateAndCleanPhone = (phone) => {
      if (!phone || typeof phone !== "string") return null;

      let cleanPhone = phone.trim();

      // Check length (assuming reasonable limit)
      if (cleanPhone.length > 20) {
        console.warn(`Phone number too long: ${cleanPhone}`);
        return null;
      }

      return cleanPhone;
    };

    // Start database transaction
    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
      // Insert company information
      const companyInsertQuery = `INSERT INTO company_info (
                                    company_name,
                                    owner_name,
                                    address,
                                    website,
                                    established_date,
                                    logo,
                                    updated_by,
                                    created_by,
                                    created_at,
                                    updated_at
                                  ) 
                                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

      const [companyResult] = await connection.execute(companyInsertQuery, [
        company_name || null,
        owner_name || null,
        address || null,
        website || null,
        establishedDate,
        logoPath,
        updatedBy,
        createdBy,
      ]);

      const companyId = companyResult.insertId;

      // Insert phone numbers if provided
      if (phoneData && phoneData.length > 0) {
        const phoneInsertQuery = `INSERT INTO company_phones (
                                    company_info_id,
                                    phone_number,
                                    updated_by,
                                    created_by,
                                    created_at,
                                    updated_at
                                  ) VALUES (?, ?, ?, ?, NOW(), NOW())`;

        for (const phone of phoneData) {
          const cleanPhone = validateAndCleanPhone(phone.phone_number);
          if (cleanPhone) {
            await connection.execute(phoneInsertQuery, [
              companyId,
              cleanPhone,
              phone.updated_by || updatedBy,
              phone.created_by || createdBy,
            ]);
          }
        }
      }

      // Insert email addresses if provided
      if (emailData && emailData.length > 0) {
        const emailInsertQuery = `INSERT INTO company_emails (
                                    company_info_id,
                                    email_address,
                                    updated_by,
                                    created_by,
                                    created_at,
                                    updated_at
                                  ) VALUES (?, ?, ?, ?, NOW(), NOW())`;

        for (const email of emailData) {
          const cleanEmail = validateAndCleanEmail(email.email_address);
          if (cleanEmail) {
            try {
              await connection.execute(emailInsertQuery, [
                companyId,
                cleanEmail,
                email.updated_by || updatedBy,
                email.created_by || createdBy,
              ]);
            } catch (emailError) {
              console.error(
                `Failed to insert email ${cleanEmail}:`,
                emailError
              );
              // Continue with other emails instead of failing completely
            }
          }
        }
      }

      // Commit transaction
      await connection.commit();

      // Return success response
      return NextResponse.json({
        status: 200,
        success: true,
        message: "Company profile created successfully",
        data: {
          company_id: companyId,
          logo_path: logoPath,
        },
      });
    } catch (dbError) {
      // Rollback transaction on error
      await connection.rollback();
      throw dbError;
    } finally {
      // Release connection
      connection.release();
    }
  } catch (error) {
    console.error("Company creation error:", error);

    // Clean up uploaded file if there was an error after file upload
    if (logoPath) {
      try {
        const fullPath = path.join(process.cwd(), "public", logoPath);
        await fs.unlink(fullPath);
      } catch (cleanupError) {
        console.error("File cleanup error:", cleanupError);
      }
    }

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the company profile.",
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

    const { searchParams } = new URL(req.url);
    let companyId = searchParams.get("company_id");

    // Allow resolving the latest company record when client requests `latest`
    // or when no explicit company_id is provided.
    if (!companyId || companyId === "latest") {
      const [latestCompanyRows] = await db.query(
        "SELECT id FROM company_info ORDER BY id DESC LIMIT 1"
      );

      if (!latestCompanyRows || latestCompanyRows.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "No company profile found",
        });
      }

      companyId = latestCompanyRows[0].id;
    }

    console.log("Company ID:", companyId);

    // Fetch specific company by ID
    const companyQuery = `
      SELECT 
        ci.id,
        ci.company_name,
        ci.owner_name,
        ci.address,
        ci.website,
        ci.established_date,
        ci.logo,
        ci.updated_by,
        ci.updated_at,
        ci.created_by,
        ci.created_at,
        GROUP_CONCAT(DISTINCT cp.phone_number) AS phone_numbers,
        GROUP_CONCAT(DISTINCT ce.email_address) AS email_addresses
      FROM 
        company_info ci
      LEFT JOIN 
        company_phones cp ON ci.id = cp.company_info_id
      LEFT JOIN 
        company_emails ce ON ci.id = ce.company_info_id
      WHERE 
        ci.id = ?
      GROUP BY 
        ci.id
    `;

    const [companyRows] = await db.query(companyQuery, [companyId]);

    if (companyRows.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Company not found",
      });
    }

    const company = companyRows[0];

    // Parse phone numbers and emails into arrays
    const phones = company.phone_numbers
      ? company.phone_numbers
          .split(",")
          .map((phone) => ({ phone_number: phone.trim() }))
      : [];

    const emails = company.email_addresses
      ? company.email_addresses
          .split(",")
          .map((email) => ({ email_address: email.trim() }))
      : [];

    // Structure the response to match frontend expectations
    const responseData = {
      company_info: {
        id: company.id,
        company_name: company.company_name,
        owner_name: company.owner_name,
        address: company.address,
        website: company.website,
        established_date: company.established_date,
        logo: company.logo,
        updated_by: company.updated_by,
        updated_at: company.updated_at,
        created_by: company.created_by,
        created_at: company.created_at,
      },
      phones: phones,
      emails: emails,
    };

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Company fetched successfully",
      data: responseData,
    });
  } catch (error) {
    console.error("Company fetch error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching company data.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
export async function PUT(req) {
  let logoPath = null;
  let oldLogoPath = null;

  try {
    // Validate client request
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json(
        { status: 401, success: false, message: clientValidation.message },
        { status: 401 }
      );
    }

    await validateServerToken();

    const formData = await req.formData();
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("id");
    if (!companyId) {
      return NextResponse.json(
        { status: 400, success: false, message: "Company ID is required." },
        { status: 400 }
      );
    }

    const company_name = formData.get("company_name");
    const owner_name = formData.get("owner_name");
    const address = formData.get("address");
    const website = formData.get("website");
    const established_date = formData.get("established_date");
    const updated_by = parseInt(formData.get("updated_by"), 10);
    const phones = formData.get("phones");
    const emails = formData.get("emails");
    const logoFile = formData.get("logo");

    const establishedDate = established_date && !isNaN(Date.parse(established_date))
      ? new Date(established_date)
      : null;

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
      const [companyResult] = await connection.execute(
        "SELECT logo FROM company_info WHERE id = ?",
        [companyId]
      );

      if (companyResult.length === 0) {
        await connection.rollback();
        connection.release();
        return NextResponse.json(
          { status: 404, success: false, message: "Company not found." },
          { status: 404 }
        );
      }

      oldLogoPath = companyResult[0].logo;

      // Upload logo
      if (logoFile && logoFile instanceof File) {
        const uploadsDir = path.join(process.cwd(), "public", "uploads", "company-logos");
        await fs.mkdir(uploadsDir, { recursive: true });

        const ext = path.extname(logoFile.name);
        const fileName = `company_${Date.now()}_${Math.random().toString(36).substring(2)}${ext}`;
        const filePath = path.join(uploadsDir, fileName);

        const buffer = Buffer.from(await logoFile.arrayBuffer());
        await fs.writeFile(filePath, buffer);

        logoPath = `/uploads/company-logos/${fileName}`;
      }

      const updateFields = [];
      const updateValues = [];

      if (company_name) { updateFields.push("company_name = ?"); updateValues.push(company_name); }
      if (owner_name) { updateFields.push("owner_name = ?"); updateValues.push(owner_name); }
      if (address) { updateFields.push("address = ?"); updateValues.push(address); }
      if (website) { updateFields.push("website = ?"); updateValues.push(website); }
      if (establishedDate) { updateFields.push("established_date = ?"); updateValues.push(establishedDate); }
      if (logoPath) { updateFields.push("logo = ?"); updateValues.push(logoPath); }
      if (!isNaN(updated_by)) { updateFields.push("updated_by = ?"); updateValues.push(updated_by); }

      updateFields.push("updated_at = NOW()");
      updateValues.push(companyId);

      if (updateFields.length > 1) {
        await connection.execute(
          `UPDATE company_info SET ${updateFields.join(", ")} WHERE id = ?`,
          updateValues
        );
      }

      // Clear phones and emails
      await connection.execute("DELETE FROM company_phones WHERE company_info_id = ?", [companyId]);
      await connection.execute("DELETE FROM company_emails WHERE company_info_id = ?", [companyId]);

      // Insert phones
      const phoneList = phones && phones !== "undefined" ? JSON.parse(phones) : [];
      for (const phone of phoneList) {
        const cleanPhone = phone.phone_number?.trim().slice(0, 20);
        if (cleanPhone) {
          await connection.execute(
            `INSERT INTO company_phones (company_info_id, phone_number, updated_by, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, NOW(), NOW())`,
            [companyId, cleanPhone, phone.updated_by || updated_by, phone.created_by || updated_by]
          );
        }
      }

      // Insert emails
      const emailList = emails && emails !== "undefined" ? JSON.parse(emails) : [];
      for (const email of emailList) {
        let emailStr = email.email_address?.trim()
          .replace(/^www\.|^https?:\/\//, '');
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
          await connection.execute(
            `INSERT INTO company_emails (company_info_id, email_address, updated_by, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, NOW(), NOW())`,
            [companyId, emailStr, email.updated_by || updated_by, email.created_by || updated_by]
          );
        }
      }

      await connection.commit();
      connection.release();

      // Remove old logo if new one uploaded
      if (logoPath && oldLogoPath && oldLogoPath !== logoPath) {
        try {
          const fullPath = path.join(process.cwd(), "public", oldLogoPath);
          await fs.unlink(fullPath);
        } catch (e) {
          console.warn("Old logo deletion failed:", e);
        }
      }

      return NextResponse.json({
        status: 200,
        success: true,
        message: "Company updated successfully",
        data: {
          company_id: companyId,
          logo_path: logoPath || oldLogoPath,
        },
      });

    } catch (err) {
      await connection.rollback();
      connection.release();
      throw err;
    }

  } catch (error) {
    // Delete uploaded logo if error occurred
    if (logoPath) {
      try {
        await fs.unlink(path.join(process.cwd(), "public", logoPath));
      } catch (e) {
        console.warn("Failed to clean up uploaded file:", e);
      }
    }

    return NextResponse.json(
      {
        status: 500,
        success: false,
        message: "Something went wrong while updating company.",
        error: error?.message || "Unknown error"
      },
      { status: 500 }
    );
  }
}
