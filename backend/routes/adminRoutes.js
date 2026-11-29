import express from 'express';
import {
  verifyAdmin,
  resetAdmin,
  updateAdmin,
  getAdminUsers,
  createAdminUser,
  deleteAdminUser,
  getMongoCollections,
  getMongoDocuments,
  updateMongoDocument,
  deleteMongoDocument
} from '../controllers/adminController.js';

const router = express.Router();

router.post('/verify', verifyAdmin);
router.post('/reset', resetAdmin);
router.post('/update', updateAdmin);
router.route('/users')
  .get(getAdminUsers)
  .post(createAdminUser);
router.delete('/users/:id', deleteAdminUser);

// MongoDB Atlas Data Explorer Routes
router.get('/mongo/collections', getMongoCollections);
router.get('/mongo/documents', getMongoDocuments);
router.put('/mongo/documents/:collection/:id', updateMongoDocument);
router.delete('/mongo/documents/:collection/:id', deleteMongoDocument);

export default router;
