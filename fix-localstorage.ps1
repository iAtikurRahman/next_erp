# PowerShell script to add dynamic export to all page files
$pageFiles = @(
    "src/app/module/account/page.js",
    "src/app/module/account/bank/page.js",
    "src/app/module/account/bank_balance/page.js",
    "src/app/module/account/bank_balance/[sale_id]/page.js",
    "src/app/module/account/bank_transfer/page.js",
    "src/app/module/account/hatchery/page.js",
    "src/app/module/account/hatchery/expenditure/page.js",
    "src/app/module/account/hatchery/income/page.js",
    "src/app/module/account/loan/page.js",
    "src/app/module/account/loan/allocation/page.js",
    "src/app/module/account/loan/repayment/page.js",
    "src/app/module/account/other_income/page.js",
    "src/app/module/account/payment/page.js",
    "src/app/module/account/report/page.js",
    "src/app/module/account/withdraw/page.js",
    "src/app/module/administration/page.js",
    "src/app/module/administration/approval_record/page.js",
    "src/app/module/administration/area/page.js",
    "src/app/module/administration/authorization/page.js",
    "src/app/module/administration/company_profile/page.js",
    "src/app/module/administration/designation/page.js",
    "src/app/module/administration/employee/page.js",
    "src/app/module/administration/factory/page.js",
    "src/app/module/administration/office/page.js",
    "src/app/module/administration/transport/page.js",
    "src/app/module/administration/warehouse/page.js",
    "src/app/module/customer/page.js",
    "src/app/module/expenditure/page.js",
    "src/app/module/manufacture/page.js",
    "src/app/module/manufacture/product_stock_entry/page.js",
    "src/app/module/manufacture/prod_stock/page.js",
    "src/app/module/product/page.js",
    "src/app/module/product/products/page.js",
    "src/app/module/product/product_category/page.js",
    "src/app/module/report/page.js",
    "src/app/module/report/customer_due_report/page.js",
    "src/app/module/report/customer_report/page.js",
    "src/app/module/report/expendeture_report/page.js",
    "src/app/module/report/hatchery_report/page.js",
    "src/app/module/report/other_income_report/page.js",
    "src/app/module/report/payment_report/page.js",
    "src/app/module/report/sale_report/page.js",
    "src/app/module/report/statement/page.js",
    "src/app/module/report/supplier_due_report/page.js",
    "src/app/module/report/supplier_report/page.js",
    "src/app/module/report/supply_report/page.js",
    "src/app/module/sale/page.js",
    "src/app/module/sale/chalan/[sale_id]/page.js",
    "src/app/module/sale/gate_pass/[sale_id]/page.js",
    "src/app/module/sale/view/[sale_id]/page.js",
    "src/app/module/stock/page.js",
    "src/app/module/stock/product_stock_view/page.js",
    "src/app/module/stock/supply_stock_view/page.js",
    "src/app/module/supplier/page.js",
    "src/app/module/supply/page.js",
    "src/app/module/supply/add_product_cat/page.js",
    "src/app/module/supply/add_supply_product/page.js",
    "src/app/module/supply/add_supply_product/[sale_id]/page.js",
    "src/app/module/transportation/page.js",
    "src/app/module/transportation/daily/page.js",
    "src/app/module/transportation/driver/page.js",
    "src/app/module/transportation/helper/page.js",
    "src/app/module/transportation/monthly/page.js",
    "src/app/module/transportation/transport/page.js",
    "src/app/module/transportation/yearly/page.js",
    "src/app/profile/page.js"
)

foreach ($file in $pageFiles) {
    if (Test-Path $file) {
        $content = Get-Content $file -Raw
        if ($content -notmatch "export const dynamic = 'force-dynamic';") {
            # Add dynamic export before the default export
            $content = $content -replace "export default (\w+);", "// Force dynamic rendering to avoid localStorage issues during build`nexport const dynamic = 'force-dynamic';`n`nexport default `$1;"
            Set-Content $file $content -NoNewline
            Write-Host "Updated: $file"
        } else {
            Write-Host "Already updated: $file"
        }
    } else {
        Write-Host "File not found: $file"
    }
}

Write-Host "All files processed!" 