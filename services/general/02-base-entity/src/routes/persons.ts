import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { personController } from '../controllers/index.js'

export const personsRouter = Router()

personsRouter.post('/sync-from-inquiry', verifyToken, (req: Request, res) =>
  personController.syncFromInquiry(req, res),
)

personsRouter.post('/sync-address-from-inquiry', verifyToken, (req: Request, res) =>
  personController.syncAddressFromInquiry(req, res),
)

// شمارش persons_homo در بازهٔ تاریخ تولد (برای سرویس‌های دیگر مثل پیش‌ثبت‌نام)
personsRouter.get('/stats/homo-birth-date-range', verifyToken, (req: Request, res) =>
  personController.countPersonsHomoByBirthDateRange(req, res),
)

// زیرمسیرها قبل از /:id
personsRouter.get('/:personId/student-enrollment', verifyToken, (req: Request, res) =>
  personController.getStudentEnrollment(req, res),
)
personsRouter.get('/:personId/full', verifyToken, (req: Request, res) => personController.getFull(req, res))
personsRouter.get('/:personId/contacts', verifyToken, (req: Request, res) => personController.getContacts(req, res))
personsRouter.post('/:personId/contacts', verifyToken, (req: Request, res) => personController.addContact(req, res))
personsRouter.patch('/:personId/contacts/:contactId', verifyToken, (req: Request, res) => personController.updateContact(req, res))
personsRouter.delete('/:personId/contacts/:contactId', verifyToken, (req: Request, res) => personController.deleteContact(req, res))
personsRouter.get('/:personId/addresses', verifyToken, (req: Request, res) => personController.getAddresses(req, res))
personsRouter.get('/:personId/addresses/:addressId', verifyToken, (req: Request, res) => personController.getAddressById(req, res))
personsRouter.post('/:personId/addresses', verifyToken, (req: Request, res) => personController.addAddress(req, res))
personsRouter.patch('/:personId/addresses/:addressId', verifyToken, (req: Request, res) => personController.updateAddress(req, res))
personsRouter.delete('/:personId/addresses/:addressId', verifyToken, (req: Request, res) => personController.deleteAddress(req, res))
personsRouter.get('/:personId/demographics', verifyToken, (req: Request, res) => personController.getDemographics(req, res))
personsRouter.put('/:personId/demographics', verifyToken, (req: Request, res) => personController.putDemographics(req, res))
personsRouter.get('/:personId/family', verifyToken, (req: Request, res) => personController.getFamily(req, res))
personsRouter.get('/:personId/children', verifyToken, (req: Request, res) => personController.getChildren(req, res))
personsRouter.post('/:personId/family', verifyToken, (req: Request, res) => personController.addFamily(req, res))
personsRouter.patch('/:personId/family/:rowId', verifyToken, (req: Request, res) => personController.updateFamily(req, res))
personsRouter.delete('/:personId/family/:rowId', verifyToken, (req: Request, res) => personController.deleteFamily(req, res))
personsRouter.get('/:personId/profession', verifyToken, (req: Request, res) => personController.getProfession(req, res))
personsRouter.put('/:personId/profession', verifyToken, (req: Request, res) => personController.putProfession(req, res))

// لیست و ایجاد و یک شخص — display-names و / باید قبل از GET /:id بمانند تا با id=«display-names» قاطی نشود (سازگاری IAM / exam-centers / …)
personsRouter.get('/', verifyToken, (req: AuthRequest, res) => personController.list(req, res))
personsRouter.get('/display-names', verifyToken, (req: Request, res) => personController.getDisplayNames(req, res))
personsRouter.post('/', verifyToken, (req: AuthRequest, res) => personController.create(req, res))
personsRouter.get('/:id', verifyToken, (req: Request, res) => personController.getById(req, res))
personsRouter.patch('/:id', verifyToken, (req: Request, res) => personController.update(req, res))
personsRouter.delete('/:id', verifyToken, (req: Request, res) => personController.remove(req, res))
