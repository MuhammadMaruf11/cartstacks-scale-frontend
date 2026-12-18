"use client";

import { Button } from "antd";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import {
  FilePdfOutlined,
  FileExcelOutlined,
  PrinterOutlined,
} from "@ant-design/icons";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface GlobalTableActionsProps {
  tableId: string;
  fileName?: string;
  title?: string;
}

const GlobalTableActions: React.FC<GlobalTableActionsProps> = ({
  tableId,
  fileName = "report",
  title = "Table Report",
}) => {
  // DOM থেকে টেবিল ডেটা এক্সট্রাক্ট করার ফাংশন
  const extractTableData = () => {
    const tableElement = document.getElementById(tableId);
    if (!tableElement) {
      toast.error("Table not found!");
      return { headers: [], rows: [] };
    }

    const headers: string[] = [];
    const rows: string[][] = [];

    // Table Headers (th)
    const thElements = tableElement.querySelectorAll("thead th");
    thElements.forEach((th) => {
      // যদি শেষের কলামটি 'Action' হয়, তবে সেটি বাদ দিতে পারেন
      const text = th.textContent?.trim() || "";
      if (text && text.toLowerCase() !== "action") {
        headers.push(text);
      }
    });

    // Table Rows (td)
    const trElements = tableElement.querySelectorAll("tbody tr");
    trElements.forEach((tr) => {
      const rowData: string[] = [];
      const tdElements = tr.querySelectorAll("td");

      tdElements.forEach((td, idx) => {
        // হেডার অনুযায়ী শুধু প্রয়োজনীয় কলামগুলো নেওয়া
        if (idx < headers.length) {
          rowData.push(td.textContent?.trim() || "");
        }
      });
      if (rowData.length > 0) {
        rows.push(rowData);
      }
    });

    return { headers, rows };
  };

  // ১. PDF ডাউনলোড (সুন্দর ডিজাইন সহ)
  const handleDownloadPDF = () => {
    const { headers, rows } = extractTableData();
    if (rows.length === 0) {
      notify.warning("No data available to export!");
      return;
    }

    const doc = new jsPDF("l", "mm", "a4"); // Landscape A4

    // Header Title Styling
    doc.setFontSize(16);
    doc.setTextColor(40, 40, 40);
    doc.text(title, 14, 15);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 22);

    // AutoTable Styling (Professional Look)
    autoTable(doc, {
      startY: 28,
      head: [headers],
      body: rows,
      theme: "grid",
      headStyles: {
        fillColor: [16, 185, 129], // Emerald green matching your theme
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      bodyStyles: {
        textColor: [50, 50, 50],
        halign: "center",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      styles: {
        fontSize: 9,
        cellPadding: 4,
      },
    });

    doc.save(`${fileName}.pdf`);
    toast.success("PDF downloaded successfully!");
  };

  // ২. Excel ডাউনলোড
  const handleDownloadExcel = () => {
    const tableElement = document.getElementById(tableId);
    if (!tableElement) {
      toast.error("Table not found!");
      return;
    }

    // SheetJS দিয়ে সরাসরি টেবিল থেকে এক্সেল তৈরি
    const wb = XLSX.utils.table_to_book(tableElement, { sheet: "Sheet1" });
    XLSX.writeFile(wb, `${fileName}.xlsx`);
    toast.success("Excel downloaded successfully!");
  };

  // ৩. প্রিন্ট করা
  const handlePrint = () => {
    const tableElement = document.getElementById(tableId);
    if (!tableElement) {
      toast.error("Table not found!");
      return;
    }

    const printWindow = window.open("", "", "height=600,width=800");
    if (printWindow) {
      printWindow.document.write("<html><head><title>Print Report</title>");
      printWindow.document.write(`
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: center; font-size: 12px; }
          th { background-color: #10b981; color: white; }
          h2 { color: #333; }
        </style>
      `);
      printWindow.document.write("</head><body>");
      printWindow.document.write(`<h2>${title}</h2>`);
      printWindow.document.write(tableElement.outerHTML);
      printWindow.document.write("</body></html>");
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
  };

  return (
    <div className="mb-4 justify-center flex gap-2">
      <Button
        variant="solid"
        color="red"
        icon={<FilePdfOutlined />}
        className="bg-badge-discount hover:bg-badge-discount/90 border-none flex items-center"
        onClick={handleDownloadPDF}
      >
        PDF
      </Button>
      <Button
        variant="solid"
        color="green"
        icon={<FileExcelOutlined />}
        className="bg-primary hover:bg-primary/90 border-none flex items-center"
        onClick={handleDownloadExcel}
      >
        Excel
      </Button>
      <Button
        variant="solid"
        color="default"
        icon={<PrinterOutlined />}
        className="flex items-center border-border-subtle hover:border-border-subtle"
        onClick={handlePrint}
      >
        Print
      </Button>
    </div>
  );
};

export default GlobalTableActions;
