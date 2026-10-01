import { body } from "express-validator";

const userRegisterValidator = () => {
  return [
    body("email")
      .trim()
      .notEmpty()
      .withMessage("Email is required")
      .isEmail()
      .withMessage("Email is invalid"),
    body("username")
      .trim()
      .notEmpty()
      .withMessage("Username is required")
      .isLowercase()
      .withMessage("Username must be in lowercase")
      .isLength({ min: 3 })
      .withMessage("Username must be at least 3 characters"),
    body("password")
      .trim()
      .notEmpty()
      .withMessage("Password can not be empty")
      .isLength({ min: 6 })
      .withMessage("Password must be atleast 6 characters"),
  ];
};

const userLoginValidator = () => {
  return [
    body("email")
      .trim()
      .custom((value, { req }) => {
        if (!value && !req.body.username?.trim()) {
          throw new Error("Email or username is required");
        }
        return true;
      })
      .if((value) => Boolean(value))
      .isEmail()
      .withMessage("Email is invalid"),

    body("username")
      .trim()
      .if((value) => Boolean(value))
      .isLowercase()
      .withMessage("Username must be in lowercase")
      .isLength({ min: 3 })
      .withMessage("Username must be at least 3 characters"),

    body("password")
      .trim()
      .notEmpty()
      .withMessage("Password can not be empty")
      .isLength({ min: 6 })
      .withMessage("Password must be atleast 6 characters"),
  ];
};

export { userRegisterValidator, userLoginValidator };
