import razorpay from "../services/razorpay.service.js";

export const addWorkerBankAccount = async (req, res) => {
  try {

    const { name, email, phone, accountNumber, ifsc } = req.body;

    // STEP 1: create Razorpay contact
    const contact = await razorpay.contacts.create({
      name: name,
      email: email,
      contact: phone,
      type: "employee",
      reference_id: "worker_" + Date.now(),
    });

    // STEP 2: create fund account (bank)
    const fundAccount = await razorpay.fund_accounts.create({
      contact_id: contact.id,
      account_type: "bank_account",
      bank_account: {
        name: name,
        ifsc: ifsc,
        account_number: accountNumber,
      },
    });

    res.json({
      success: true,
      contact_id: contact.id,
      fund_account_id: fundAccount.id,
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "Failed to add bank account",
    });
  }
};